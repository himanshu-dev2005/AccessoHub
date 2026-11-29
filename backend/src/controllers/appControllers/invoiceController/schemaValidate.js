const Joi = require('joi');
const schema = Joi.object({
  client: Joi.alternatives().try(Joi.string(), Joi.object()).required(),
  prefix: Joi.string().allow('').optional(),
  number: Joi.number().required(),
  year: Joi.number().required(),
  status: Joi.string().optional(),
  saleType: Joi.string().valid('wholesale', 'retail').optional(),
  notes: Joi.string().allow(''),
  expiredDate: Joi.date().optional().allow(null, ''),
  date: Joi.date().required(),
  discount: Joi.number().min(0).optional(),
  paidAmount: Joi.number().min(0).optional(),
  paymentMode: Joi.string().allow('', null).optional(),
  paymentRef: Joi.string().allow('', null).optional(),
  // array cannot be empty
  items: Joi.array()
    .items(
      Joi.object({
        _id: Joi.string().allow('').optional(),
        product: Joi.string().allow('', null).optional(),
        itemName: Joi.string().required(),
        description: Joi.string().allow(''),
        quantity: Joi.number().required(),
        price: Joi.number().required(),
        total: Joi.number().required(),
      }).required()
    )
    .required(),
  taxRate: Joi.alternatives().try(Joi.number(), Joi.string()).required(),
});

module.exports = schema;
