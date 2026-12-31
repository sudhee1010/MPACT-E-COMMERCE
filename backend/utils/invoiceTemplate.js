import { formatOrderNumber } from "./formatOrderId.js";

export const invoiceTemplate = (order) => `
<!DOCTYPE html>
<html>
<head>
  <style>
    body {
      font-family: Arial, sans-serif;
      padding: 40px;
      color: #333;
    }
    h1 {
      text-align: right;
    }
    .header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 30px;
    }
    .box {
      margin-bottom: 20px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }
    th, td {
      border: 1px solid #ddd;
      padding: 10px;
      text-align: left;
    }
    th {
      background: #f3f3f3;
    }
    .total {
      text-align: right;
      font-weight: bold;
      font-size: 16px;
    }
  </style>
</head>

<body>
  <div class="header">
    <div>
      <h2>MPACT</h2>
      <p>Official Invoice</p>
    </div>
    <h1>INVOICE</h1>
  </div>

  <div class="box">
    <strong>Order ID:</strong> #${formatOrderNumber(order)}<br/>
    <strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString("en-IN")}<br/>
    <strong>Status:</strong> PAID
  </div>

  <div class="box">
    <strong>Bill To:</strong><br/>
    ${order.shippingAddress.address}<br/>
    ${order.shippingAddress.city} - ${order.shippingAddress.pincode}<br/>
    Phone: ${order.shippingAddress.phone}
  </div>

  <table>
    <tr>
      <th>Item</th>
      <th>Qty</th>
      <th>Price</th>
      <th>Total</th>
    </tr>
    ${order.orderItems.map(item => `
      <tr>
        <td>${item.name}</td>
        <td>${item.quantity}</td>
        <td>₹ ${item.price}</td>
        <td>₹ ${item.price * item.quantity}</td>
      </tr>
    `).join("")}
  </table>

  <p class="total">Subtotal: ₹ ${(order.subtotal || (order.orderItems || []).reduce((s, i) => s + i.price * i.quantity, 0)).toFixed(2)}</p>
  ${order.discount > 0 ? `<p class="total">Discount ${order.appliedCoupon?.code ? `(${order.appliedCoupon.code})` : ""}: -₹ ${order.discount.toFixed(2)}</p>` : ""}
  <p class="total">Tax: ₹ ${order.taxAmount.toFixed(2)}</p>
  <p class="total">Shipping Charge: ₹ ${(order.shippingCharge ?? 40).toFixed(2)}</p>
  ${(order.codCharge || 0) > 0 ? `<p class="total">COD Fee: ₹ ${order.codCharge.toFixed(2)}</p>` : ""}
  <p class="total">Total Order Value: ₹ ${order.totalAmount.toFixed(2)}</p>
  ${(order.paymentMethod || "").toUpperCase() === "COD" && order.codFeePayment?.status === "paid" ? `
    <p class="total">COD Fee Paid Upfront (Online): ₹ ${(order.codFeePayment.paidAmount ?? order.codCharge ?? 0).toFixed(2)}</p>
    <p class="total">${order.deliveryPayment?.status === "collected" ? "Delivery Balance (Collected)" : "Remaining Payable at Delivery"}: ₹ ${(order.deliveryPayment?.status === "collected" ? 0 : (order.deliveryPayment?.balanceAmount ?? Math.max(order.totalAmount - (order.codFeePayment.paidAmount ?? order.codCharge ?? 0), 0))).toFixed(2)}</p>
  ` : ""}

  <p style="text-align:center;margin-top:40px">
    Thank you for shopping with MPACT!
  </p>
</body>
</html>
`;
