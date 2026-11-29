const mongoose = require('../../../db');

const Model = mongoose.model('Invoice');

const custom = require('../../pdfController');

const { calculate } = require('../../../helpers');
const schema = require('./schemaValidate');
const { adjustStockForInvoice } = require('./stockSync');

const update = async (req, res) => {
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

  const previousInvoice = await Model.findOne({
    _id: req.params.id,
    removed: false,
  });

  const { credit = 0 } = previousInvoice;

  const {
    items = [],
    taxRate = 0,
    discount = 0,
    paidAmount,
    paymentMode = null,
    paymentRef = '',
  } = value;

  if (items.length === 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Items cannot be empty',
    });
  }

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

  let nextCredit = credit;
  delete body.paidAmount;
  delete body.paymentMode;
  delete body.paymentRef;

  if (paidAmount !== undefined && Number(paidAmount) > credit) {
    const additionalPayment = Math.min(
      Math.max(0, calculate.sub(total, credit)),
      calculate.sub(Number(paidAmount), credit)
    );
    if (additionalPayment > 0) {
      const Payment = mongoose.model('Payment');
      const paymentCount = await Payment.countDocuments({ removed: false });
      const paymentData = {
        createdBy: req.admin._id,
        number: paymentCount + 1,
        client:
          previousInvoice.client?._id
            ? previousInvoice.client._id.toString()
            : previousInvoice.client,
        invoice: req.params.id,
        date: body.date || new Date(),
        amount: additionalPayment,
        currency: previousInvoice.currency || 'INR',
        ref: paymentRef || '',
        description: `Payment on invoice ${body.prefix || previousInvoice.prefix || 'INV-'}${body.number || previousInvoice.number}`,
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
      nextCredit = calculate.add(credit, additionalPayment);
      const existingPayments = Array.isArray(previousInvoice.payment)
        ? previousInvoice.payment.map((p) => (p?._id ? p._id.toString() : p))
        : [];
      body['payment'] = [...existingPayments, paymentDoc._id.toString()];
      body['credit'] = nextCredit;
    }
  }

  body['subTotal'] = subTotal;
  body['taxTotal'] = taxTotal;
  body['discount'] = discount;
  body['total'] = total;
  body['items'] = items;
  body['pdf'] = 'invoice-' + req.params.id + '.pdf';
  if (body.hasOwnProperty('currency')) {
    delete body.currency;
  }
  // Find document by id and updates with the required fields

  let paymentStatus =
    total <= nextCredit ? 'paid' : nextCredit > 0 ? 'partially' : 'unpaid';
  body['paymentStatus'] = paymentStatus;

  const result = await Model.findOneAndUpdate({ _id: req.params.id, removed: false }, body, {
    new: true, // return the new result instead of the old one
  }).exec();

  await adjustStockForInvoice(previousInvoice, result);

  // Returning successfull response

  return res.status(200).json({
    success: true,
    result,
    message: 'we update this document ',
  });
};

module.exports = update;
