const mongoose = require('../../../db');

const Model = mongoose.model('Invoice');

const { calculate } = require('../../../helpers');
const { increaseBySettingKey, loadSettings } = require('../../../middlewares/settings');
const schema = require('./schemaValidate');
const { adjustStockForInvoice } = require('./stockSync');

const create = async (req, res) => {
  let body = req.body;

  const { error, value } = schema.validate(body);
  if (error) {
    const { details } = error;
    return res.status(400).json({
      success: false,
      result: null,
      message: details[0]?.message,
    });
  }

  const {
    items = [],
    taxRate = 0,
    discount = 0,
    paidAmount = 0,
    paymentMode = null,
    paymentRef = '',
  } = value;

  // default
  let subTotal = 0;
  let taxTotal = 0;
  let total = 0;

  //Calculate the items array with subTotal, total, taxTotal
  items.map((item) => {
    let total = calculate.multiply(item['quantity'], item['price']);
    //sub total
    subTotal = calculate.add(subTotal, total);
    //item total
    item['total'] = total;
  });
  taxTotal = calculate.multiply(subTotal, taxRate / 100);
  const grossTotal = calculate.add(subTotal, taxTotal);
  total = Math.max(0, calculate.sub(grossTotal, discount));

  const appliedCredit = Math.min(total, Math.max(0, Number(paidAmount) || 0));

  body['subTotal'] = subTotal;
  body['taxTotal'] = taxTotal;
  body['discount'] = discount;
  body['total'] = total;
  body['credit'] = appliedCredit;
  body['items'] = items;
  delete body.paidAmount;
  delete body.paymentMode;
  delete body.paymentRef;

  if (body['prefix'] === undefined) {
    body['prefix'] = 'INV-';
  }
  if (!body['status']) {
    body['status'] = 'sent';
  }

  let paymentStatus =
    total === 0 || appliedCredit >= total
      ? 'paid'
      : appliedCredit > 0
      ? 'partially'
      : 'unpaid';

  body['paymentStatus'] = paymentStatus;
  body['createdBy'] = req.admin._id;
  if (!body['currency']) {
    const settings = await loadSettings();
    body['currency'] = settings['default_currency_code'] || 'INR';
  }

  // Creating a new document in the collection
  const result = await new Model(body).save();
  const fileId = 'invoice-' + result._id + '.pdf';

  const updateFields = { pdf: fileId };

  if (appliedCredit > 0) {
    const Payment = mongoose.model('Payment');
    const paymentCount = await Payment.countDocuments({ removed: false });
    const paymentData = {
      createdBy: req.admin._id,
      number: paymentCount + 1,
      client: result.client?._id ? result.client._id.toString() : result.client,
      invoice: result._id.toString(),
      date: body.date || new Date(),
      amount: appliedCredit,
      currency: body.currency,
      ref: paymentRef || '',
      description: `Payment on invoice ${body.prefix || 'INV-'}${body.number}`,
    };
    if (paymentMode) {
      paymentData.paymentMode = paymentMode;
    }
    const paymentDoc = await new Payment(paymentData).save();
    await Payment.findOneAndUpdate(
      { _id: paymentDoc._id.toString() },
      { pdf: 'payment-' + paymentDoc._id + '.pdf' },
      { new: true }
    ).exec();
    updateFields.payment = [paymentDoc._id.toString()];
  }

  const updateResult = await Model.findOneAndUpdate(
    { _id: result._id },
    updateFields,
    {
      new: true,
    }
  ).exec();
  // Returning successfull response

  await adjustStockForInvoice(null, updateResult);

  increaseBySettingKey({
    settingKey: 'last_invoice_number',
  });

  // Returning successfull response
  return res.status(200).json({
    success: true,
    result: updateResult,
    message: 'Invoice created successfully',
  });
};

module.exports = create;
