const mongoose = require('../../../db');

const NON_DEDUCTING_STATUSES = new Set(['draft', 'cancelled', 'refunded']);

function isStockActiveStatus(status) {
  return !NON_DEDUCTING_STATUSES.has(String(status || '').toLowerCase());
}

function resolveProductId(item, productsByName) {
  if (item?.product) {
    return item.product._id ? item.product._id.toString() : String(item.product);
  }
  const key = String(item?.itemName || '').trim().toLowerCase();
  if (!key) return null;
  const matched = productsByName.get(key);
  return matched ? matched._id.toString() : null;
}

/**
 * Automatically adjusts Product.stock when an invoice is created, updated, converted, or removed.
 * Active invoices (sent/pending/on hold) deduct stock; draft/cancelled/refunded/deleted restore it.
 */
async function adjustStockForInvoice(previousInvoice, nextInvoice) {
  const prevActive = Boolean(previousInvoice && isStockActiveStatus(previousInvoice.status));
  const nextActive = Boolean(nextInvoice && isStockActiveStatus(nextInvoice.status));

  const prevItems = prevActive && Array.isArray(previousInvoice.items) ? previousInvoice.items : [];
  const nextItems = nextActive && Array.isArray(nextInvoice.items) ? nextInvoice.items : [];

  if (prevItems.length === 0 && nextItems.length === 0) return;

  const Product = mongoose.model('Product');
  const allProducts = await Product.find({ removed: false }).exec();
  const productsById = new Map();
  const productsByName = new Map();

  for (const prod of allProducts) {
    const idStr = prod._id.toString();
    productsById.set(idStr, prod);
    if (prod.name) {
      productsByName.set(String(prod.name).trim().toLowerCase(), prod);
    }
  }

  const deltas = new Map();

  for (const item of prevItems) {
    const qty = Number(item?.quantity) || 0;
    if (qty <= 0) continue;
    const prodId = resolveProductId(item, productsByName);
    if (prodId && productsById.has(prodId)) {
      deltas.set(prodId, (deltas.get(prodId) || 0) + qty);
    }
  }

  for (const item of nextItems) {
    const qty = Number(item?.quantity) || 0;
    if (qty <= 0) continue;
    const prodId = resolveProductId(item, productsByName);
    if (prodId && productsById.has(prodId)) {
      deltas.set(prodId, (deltas.get(prodId) || 0) - qty);
    }
  }

  for (const [prodId, delta] of deltas.entries()) {
    if (delta === 0) continue;
    const prod = productsById.get(prodId);
    const currentStock = Number(prod?.stock) || 0;
    const nextStock = Math.max(0, currentStock + delta);
    await Product.findOneAndUpdate(
      { _id: prodId, removed: false },
      { $set: { stock: nextStock, updated: new Date() } },
      { new: true }
    ).exec();
  }
}

module.exports = { adjustStockForInvoice, isStockActiveStatus };
