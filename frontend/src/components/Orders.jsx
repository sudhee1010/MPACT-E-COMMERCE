import React, { useEffect, useState } from 'react';
import api from "../api/axios";
import { formatOrderNumber } from "../utils/formatOrderId";
import { Search, Eye, Truck, RefreshCw, FileText, Package, XCircle, ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/Dialog';
import { Input } from '../components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/Select';
import { AdminPagination } from '../components/ui/AdminPagination';
import toast from "react-hot-toast";
import {
  DELIVERED_STATUS_ERROR,
  isValidOrderStatusTransition
} from "../utils/orderStatusTransitions";
import {
  adminPushOrderToShiprocket,
  adminFetchOrderCouriers,
  adminAssignOrderAwb,
  adminScheduleOrderPickup,
  adminGenerateOrderLabel,
  adminGenerateOrderManifest,
  adminCancelOrderShipment,
  trackOrderLive,
} from "../api/shiprocketApi";

export function Orders() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [srLoadingAction, setSrLoadingAction] = useState("");
  const [orderCouriers, setOrderCouriers] = useState([]);
  const [selectedCourierId, setSelectedCourierId] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const syncSelectedOrderState = (updatedOrder) => {
    if (!updatedOrder) return;
    setSelectedOrder((curr) => (curr && curr._id === updatedOrder._id ? { ...curr, ...updatedOrder } : updatedOrder));
    setSelectedStatus(normalizeStatus(updatedOrder.orderStatus));
    setOrders((prev) =>
      prev.map((o) => (o._id === updatedOrder._id ? { ...o, ...updatedOrder } : o))
    );
  };

  const handlePushToShiprocket = async (orderId) => {
    try {
      setSrLoadingAction("create");
      const { data } = await adminPushOrderToShiprocket(orderId);
      syncSelectedOrderState(data.order);
      toast.success(data.message || "Order pushed to Shiprocket");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to push order to Shiprocket");
      await fetchOrders();
    } finally {
      setSrLoadingAction("");
    }
  };

  const handleLoadOrderCouriers = async (orderId) => {
    try {
      setSrLoadingAction("couriers");
      const { data } = await adminFetchOrderCouriers(orderId);
      const list = data.couriers || [];
      setOrderCouriers(list);
      if (list.length > 0) {
        const defaultId =
          selectedOrder?.shiprocket?.selectedCourierId ||
          data.recommendedCourier?.courierCompanyId ||
          list[0].courierCompanyId;
        setSelectedCourierId(String(defaultId));
        toast.success(`Loaded ${list.length} serviceable couriers`);
      } else {
        toast.error("No serviceable couriers found for this pincode");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to fetch couriers");
    } finally {
      setSrLoadingAction("");
    }
  };

  const handleAssignAwb = async (orderId, schedulePickup = false) => {
    try {
      setSrLoadingAction(schedulePickup ? "awb_pickup" : "awb");
      const payload = { schedulePickup };
      if (selectedCourierId) {
        payload.courierId = Number(selectedCourierId);
      }
      const { data } = await adminAssignOrderAwb(orderId, payload);
      syncSelectedOrderState(data.order);
      toast.success(data.message || "AWB assigned successfully");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to assign AWB");
    } finally {
      setSrLoadingAction("");
    }
  };

  const handleSchedulePickup = async (orderId) => {
    try {
      setSrLoadingAction("pickup");
      const { data } = await adminScheduleOrderPickup(orderId);
      syncSelectedOrderState(data.order);
      toast.success(data.message || "Pickup scheduled");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to schedule pickup");
    } finally {
      setSrLoadingAction("");
    }
  };

  const handleDownloadLabel = async (orderId) => {
    try {
      setSrLoadingAction("label");
      const { data } = await adminGenerateOrderLabel(orderId);
      if (data.order) syncSelectedOrderState(data.order);
      if (data.labelUrl) {
        window.open(data.labelUrl, "_blank", "noopener,noreferrer");
        toast.success("Shipping label ready");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to generate shipping label");
    } finally {
      setSrLoadingAction("");
    }
  };

  const handleDownloadManifest = async (orderId) => {
    try {
      setSrLoadingAction("manifest");
      const { data } = await adminGenerateOrderManifest(orderId);
      if (data.order) syncSelectedOrderState(data.order);
      if (data.manifestUrl) {
        window.open(data.manifestUrl, "_blank", "noopener,noreferrer");
        toast.success("Manifest ready");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to generate manifest");
    } finally {
      setSrLoadingAction("");
    }
  };

  const handleSyncTracking = async (orderId) => {
    try {
      setSrLoadingAction("track");
      const { data } = await trackOrderLive(orderId);
      syncSelectedOrderState({
        ...selectedOrder,
        _id: orderId,
        orderStatus: data.orderStatus || selectedOrder?.orderStatus,
        paymentStatus: data.paymentStatus || selectedOrder?.paymentStatus,
        shiprocket: data.shiprocket,
      });
      toast.success(data.message || "Live tracking synced");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to sync live tracking");
    } finally {
      setSrLoadingAction("");
    }
  };

  const handleCancelShiprocket = async (orderId) => {
    try {
      setSrLoadingAction("cancel_sr");
      const { data } = await adminCancelOrderShipment(orderId);
      syncSelectedOrderState(data.order);
      toast.success(data.message || "Shiprocket shipment cancelled");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to cancel Shiprocket shipment");
    } finally {
      setSrLoadingAction("");
    }
  };


  const normalizeStatus = (status) => {
    const map = {
      initiated: "Pending",
      placed: "Processing",
      packed: "Processing",
      shipped: "Shipped",
      delivered: "Delivered",
      cancelled: "Cancelled",
      return_requested: "Return Requested",
      returned: "Returned"
    };
    return map[status] || status;
  };

  const formatINR = (num) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(num);

  const filteredOrders = orders.filter((order) => {
    const query = searchTerm.trim().toLowerCase().replace(/^#/, "");
    const shortId = formatOrderNumber(order).toLowerCase();
    const matchesSearch =
      shortId.includes(query) ||
      order._id.toLowerCase().includes(query) ||
      order.user?.name?.toLowerCase().includes(query) ||
      order.orderItems.some(item =>
        item.name.toLowerCase().includes(query)
      );

    const matchesStatus =
      filterStatus === "all" ||
      normalizeStatus(order.orderStatus) === filterStatus;


    return matchesSearch && matchesStatus;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStatus]);

  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );


  const getStatusColor = (status) => {
    switch (status) {
      case 'Delivered':
        return 'bg-green-900/50 text-green-400 border border-green-700';
      case 'Shipped':
        return 'bg-blue-900/50 text-blue-400 border border-blue-700';
      case 'Processing':
        return 'bg-yellow-900/50 text-yellow-400 border border-yellow-700';
      case 'Pending':
        return 'bg-orange-900/50 text-orange-400 border border-orange-700';
      case 'Cancelled':
        return 'bg-red-900/50 text-red-400 border border-red-700';
      default:
        return 'bg-gray-900/50 text-gray-400 border border-gray-700';
    }
  };

  const getPaymentColor = (status, method) => {
    switch (status) {
      case "paid":
        return "bg-green-900/50 text-green-400 border border-green-700";
      case "partially_paid":
        return "bg-sky-900/50 text-sky-300 border border-sky-700";
      case "pending":
        return method === "COD"
          ? "bg-purple-900/50 text-purple-400 border border-purple-700"
          : "bg-yellow-900/50 text-yellow-400 border border-yellow-700";
      case "failed":
        return "bg-red-900/50 text-red-400 border border-red-700";
      case "refunded":
        return "bg-blue-900/50 text-blue-400 border border-blue-700";
      default:
        return "bg-gray-900/50 text-gray-400 border border-gray-700";
    }
  };

  const formatPaymentStatusLabel = (status) => {
    const map = {
      paid: "PAID",
      partially_paid: "PARTIALLY PAID",
      pending: "PENDING",
      failed: "FAILED",
      cancelled: "CANCELLED",
      refunded: "REFUNDED",
      expired: "EXPIRED",
    };
    return map[status] || String(status || "").toUpperCase();
  };



  const fetchOrders = async () => {
    try {
      const { data } = await api.get("/api/admin/orders");
      setOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const denormalizeStatus = (status) => {
    const map = {
      Pending: "initiated",
      Processing: "placed",
      Shipped: "shipped",
      Delivered: "delivered",
      Cancelled: "cancelled",
      Returned: "returned",
      "Return Requested": "return_requested"
    };
    return map[status];
  };


  // const updateOrderStatus = async (orderId, newStatus) => {
  //   if (newStatus === "Delivered") return;
  //   try {
  //     await api.put(`/api/admin/orders/${orderId}/status`, {
  //       status: denormalizeStatus(newStatus)
  //     });

  //     fetchOrders();
  //   } catch (err) {
  //     console.error(err);
  //   }
  // };


  const updateOrderStatus = async (orderId, newStatus) => {
    const order = orders.find((item) => item._id === orderId);
    const currentStatus = normalizeStatus(order?.orderStatus);

    if (!isValidOrderStatusTransition(currentStatus, newStatus)) {
      toast.error(
        currentStatus === "Delivered"
          ? DELIVERED_STATUS_ERROR
          : "Invalid order status transition"
      );
      setSelectedStatus(currentStatus);
      return;
    }

    const backendStatus = denormalizeStatus(newStatus);

    try {
      let response;
      if (backendStatus === "delivered") {
        response = await api.put(`/api/admin/orders/orders/${orderId}/deliver`);
        toast.success("Order marked as Delivered");
      } else {
        response = await api.put(`/api/admin/orders/${orderId}/status`, {
          status: backendStatus
        });
        toast.success(`Order marked as ${newStatus}`);
      }

      const updatedOrder = response.data.order || response.data;
      setSelectedOrder((currentOrder) => ({ ...currentOrder, ...updatedOrder }));
      setSelectedStatus(normalizeStatus(updatedOrder.orderStatus));
      await fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update order status");
    }
  };

  const markAsPaid = async (orderId) => {
    try {
      const { data } = await api.post(`/api/admin/orders/${orderId}/collect-delivery`);
      toast.success(data.message || "Delivery balance collected & order marked fully paid");
      if (data.order) {
        syncSelectedOrderState(data.order);
      }
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to record delivery collection");
    }
  };



  // const updateOrderStatus = async (orderId, newStatus) => {
  //   const backendStatus = denormalizeStatus(newStatus);

  //   // 🔥 Optimistic UI update
  //   setOrders((prev) =>
  //     prev.map((o) =>
  //       o._id === orderId
  //         ? { ...o, orderStatus: backendStatus }
  //         : o
  //     )
  //   );

  //   try {
  //     await api.put(`/api/admin/orders/${orderId}/status`, {
  //       status: backendStatus
  //     });

  //     toast.success(`Order marked as ${newStatus}`);
  //   } catch (err) {
  //     toast.error("Failed to update order status");

  //     // ❌ rollback on error
  //     fetchOrders();
  //   }
  // };

  const approveReturn = async (orderId) => {
    try {
      await api.put(`/api/admin/orders/${orderId}/approve-return`);
      toast.success("Return approved");
      fetchOrders();
    } catch (err) {
      toast.error("Failed to approve return");
    }
  };

  const rejectReturn = async (orderId) => {
    try {
      await api.put(`/api/admin/orders/${orderId}/reject-return`);
      toast.success("Return rejected");
      fetchOrders();
    } catch (err) {
      toast.error("Failed to reject return");
    }
  };

  const downloadInvoice = async (orderId) => {
    try {
      const response = await api.get(`/api/invoice/admin/${orderId}`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `INV-${orderId.slice(-6).toUpperCase()}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Invoice downloaded!");
    } catch (err) {
      toast.error("Failed to generate invoice");
    }
  };






  if (loading) {
    return <div className="text-white">Loading orders...</div>;
  }
  if (!orders.length) {
    return <div className="text-gray-400">No orders found</div>;
  }




  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((status) => {
          // const count = orders.filter((o) => o.status === status).length;
          const count = orders.filter(
            (o) => normalizeStatus(o.orderStatus) === status
          ).length;


          return (
            <div key={status} className="bg-[#2a2a2a] border border-yellow-400/20 rounded-lg p-4">
              <p className="text-sm text-gray-400">{status}</p>
              <p className="text-2xl font-bold text-white mt-1">{count}</p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search
            className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
            size={20}
          />
          <Input
            placeholder="Search orders..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-[#2a2a2a] border-gray-700 text-white placeholder:text-gray-500"
          />
        </div>

        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-48 bg-[#2a2a2a] border-gray-700 text-white">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent className="bg-[#2a2a2a] border-gray-700">
            <SelectItem value="all" className="text-white hover:cursor-pointer">
              All Orders
            </SelectItem>
            <SelectItem value="Pending" className="text-white hover:cursor-pointer">
              Pending
            </SelectItem>
            <SelectItem value="Processing" className="text-white hover:cursor-pointer">
              Processing
            </SelectItem>
            <SelectItem value="Shipped" className="text-white hover:cursor-pointer">
              Shipped
            </SelectItem>
            <SelectItem value="Delivered" className="text-white hover:cursor-pointer">
              Delivered
            </SelectItem>
            <SelectItem value="Cancelled" className="text-white hover:cursor-pointer">
              Cancelled
            </SelectItem>
            <SelectItem value="Returned" className="text-white hover:cursor-pointer">
              Returned
            </SelectItem>
            <SelectItem value="Return Requested" className="text-white hover:cursor-pointer">
              Return requested
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Orders Table */}
      <div className="bg-[#2a2a2a] border border-yellow-400/20 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#1a1a1a] border-b border-gray-700">
              <tr>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Order ID</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Customer</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Product</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Quantity</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Amount</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Payment</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Method</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Status</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Shiprocket</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Date</th>
                <th className="text-left py-3 px-4 text-sm font-semibold text-gray-400">Actions</th>
              </tr>
            </thead>

            <tbody>
              {paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan="11" className="py-8 text-center text-gray-400">
                    No orders found
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((order) => (
                <tr key={order._id} className="border-b border-gray-800 hover:bg-gray-800/50">
                  <td className="py-3 px-4 text-sm font-medium text-white">#{formatOrderNumber(order)}</td>
                  <td className="py-3 px-4 text-sm text-white">{order.user?.name}</td>
                  <td className="py-3 px-4 text-sm text-gray-400">{order.orderItems[0]?.name}</td>
                  <td className="py-3 px-4 text-sm text-white">{order.orderItems.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td className="py-3 px-4 text-sm font-medium text-yellow-400">
                    {formatINR(order.totalAmount)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getPaymentColor(
                        order.paymentStatus, order.paymentMethod
                      )}`}
                    >
                      {formatPaymentStatusLabel(order.paymentStatus)}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-1 text-xs rounded-full bg-purple-900/50 text-purple-400 border border-purple-700">
                      {order.paymentMethod}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(
                        normalizeStatus(order.orderStatus)
                      )}`}
                    >
                      {normalizeStatus(order.orderStatus)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {order.shiprocket?.awbCode ? (
                      <div className="space-y-0.5">
                        <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-900/50 text-emerald-300 border border-emerald-700 font-medium">
                          {order.shiprocket.status || "AWB"}
                        </span>
                        <div className="text-gray-400 font-mono text-[11px]">
                          {order.shiprocket.awbCode}
                        </div>
                      </div>
                    ) : order.shiprocket?.shiprocketOrderId ? (
                      <span className="inline-flex px-2 py-0.5 rounded-full bg-sky-900/50 text-sky-300 border border-sky-700">
                        Synced
                      </span>
                    ) : order.shiprocket?.status === "FAILED" ? (
                      <span className="inline-flex px-2 py-0.5 rounded-full bg-red-900/50 text-red-300 border border-red-700">
                        Sync Failed
                      </span>
                    ) : (
                      <span className="text-gray-500">—</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-400">{new Date(order.createdAt).toLocaleDateString()}</td>

                  <td className="py-3 px-4">
                    <Dialog>
                      <DialogTrigger asChild>
                        <button
                          onClick={() => {
                            setSelectedOrder(order);
                            setSelectedStatus(normalizeStatus(order.orderStatus));
                            setOrderCouriers([]);
                            setSelectedCourierId(
                              order.shiprocket?.selectedCourierId
                                ? String(order.shiprocket.selectedCourierId)
                                : ""
                            );
                          }}
                          className="p-2 text-yellow-400 hover:bg-yellow-400/10 rounded-md transition-colors"
                        >
                          <Eye size={18} />
                        </button>
                      </DialogTrigger>

                      <DialogContent className="max-w-lg bg-[#2a2a2a] border-gray-700 text-white max-h-[90vh] flex flex-col">
                        <DialogHeader>
                          <DialogTitle className="text-white">Order Details</DialogTitle>
                        </DialogHeader>

                        {selectedOrder && (
                          <div className="space-y-4 py-4 overflow-y-auto flex-1 scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <p className="text-sm text-gray-400">Order ID</p>
                                <p className="font-medium text-white">#{formatOrderNumber(selectedOrder)}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-400">Date</p>
                                <p className="font-medium text-white">{new Date(selectedOrder.createdAt).toLocaleString()}</p>
                              </div>
                            </div>

                            <div className="border-t border-gray-700 pt-4">
                              <h4 className="font-semibold text-white mb-2">Customer Information</h4>
                              <div className="space-y-2">
                                <div>
                                  <p className="text-sm text-gray-400">Name</p>
                                  <p className="text-white">{selectedOrder.user?.name}</p>
                                </div>
                                <div>
                                  <p className="text-sm text-gray-400">Email</p>
                                  <p className="text-white">{selectedOrder.user?.email}</p>
                                </div>
                                {/* <div>
                                  <p className="text-sm text-gray-400">Shipping Address</p>
                                  <p className="text-white">{selectedOrder.shippingAddress.address}</p>
                                </div> */}
                                <div className="space-y-2">
                                  <div>
                                    <p className="text-sm text-gray-400">Address</p>
                                    <p className="text-white">
                                      {selectedOrder.shippingAddress?.address || "—"}
                                    </p>
                                  </div>

                                  <div className="grid grid-cols-2 gap-4">
                                    <div>
                                      <p className="text-sm text-gray-400">City</p>
                                      <p className="text-white">
                                        {selectedOrder.shippingAddress?.city || "—"}
                                      </p>
                                    </div>

                                    <div>
                                      <p className="text-sm text-gray-400">Pincode</p>
                                      <p className="text-white">
                                        {selectedOrder.shippingAddress?.pincode || "—"}
                                      </p>
                                    </div>
                                  </div>

                                  <div>
                                    <p className="text-sm text-gray-400">Phone</p>
                                    <p className="text-white">
                                      {selectedOrder.shippingAddress?.phone || "—"}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="border-t border-gray-700 pt-4">
                              <h4 className="font-semibold text-white mb-2">Order Items</h4>
                              <div className="bg-[#1a1a1a] p-3 rounded-md border border-gray-800">
                                {/* <div className="flex justify-between mb-1">
                                  <span className="text-white">{selectedOrder.product}</span>
                                  <span className="text-gray-400">×{selectedOrder.quantity}</span>
                                </div> */}
                                {selectedOrder.orderItems.map((item) => (
                                  <div key={item._id} className="flex justify-between py-1 text-sm border-b border-gray-800">
                                    <span>{item.name} × {item.quantity}</span>
                                    <span>{formatINR(item.price * item.quantity)}</span>
                                  </div>
                                ))}

                                <div className="space-y-1 mt-3 pt-2 text-sm text-gray-300">
                                  <div className="flex justify-between">
                                    <span>Subtotal</span>
                                    <span>{formatINR(selectedOrder.subtotal || selectedOrder.orderItems.reduce((s, i) => s + i.price * i.quantity, 0))}</span>
                                  </div>
                                  {selectedOrder.discount > 0 && (
                                    <div className="flex justify-between text-green-400">
                                      <span>Discount {selectedOrder.appliedCoupon?.code ? `(${selectedOrder.appliedCoupon.code})` : ""}</span>
                                      <span>-{formatINR(selectedOrder.discount)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between">
                                    <span>Tax</span>
                                    <span>{formatINR(selectedOrder.taxAmount || 0)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Shipping Charge</span>
                                    <span>{formatINR(selectedOrder.shippingCharge ?? 40)}</span>
                                  </div>
                                  {(selectedOrder.codCharge || 0) > 0 && (
                                    <div className="flex justify-between">
                                      <span>
                                        COD Fee
                                        {selectedOrder.codFeeType === "percentage" &&
                                        selectedOrder.codFeeConfigSnapshot?.percentage
                                          ? ` (${selectedOrder.codFeeConfigSnapshot.percentage}%)`
                                          : selectedOrder.codFeeType === "fixed"
                                          ? " (Fixed)"
                                          : ""}
                                      </span>
                                      <span>{formatINR(selectedOrder.codCharge)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between font-semibold text-white pt-2 border-t border-gray-700 text-base">
                                    <span>Total Order Value</span>
                                    <span className="text-yellow-400">
                                      {formatINR(selectedOrder.totalAmount)}
                                    </span>
                                  </div>
                                </div>

                                {/* COD Fee & Delivery Balance Payment Records Breakdown */}
                                {(selectedOrder.paymentMethod || "").toUpperCase() === "COD" && (
                                  <div className="mt-3 pt-3 border-t border-gray-700 space-y-2 text-xs">
                                    <div className="font-semibold text-yellow-400 uppercase tracking-wider">
                                      COD Payment Breakdown
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <span className="text-gray-400 block">COD Fee Type</span>
                                        <span className="text-white capitalize">
                                          {selectedOrder.codFeeType || selectedOrder.codFeeConfigSnapshot?.feeType || "fixed"}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-gray-400 block">Fee Config Snapshot</span>
                                        <span className="text-white">
                                          {selectedOrder.codFeeConfigSnapshot?.feeType === "percentage"
                                            ? `${selectedOrder.codFeeConfigSnapshot.percentage}% of ${formatINR(selectedOrder.codFeeConfigSnapshot.calculationBase || 0)}`
                                            : `Fixed ${formatINR(selectedOrder.codFeeConfigSnapshot?.fixedAmount ?? selectedOrder.codCharge ?? 0)}`}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-gray-400 block">COD Fee Amount</span>
                                        <span className="text-white font-semibold">
                                          {formatINR(selectedOrder.codFeePayment?.amount ?? selectedOrder.codCharge ?? 0)}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-gray-400 block">COD Fee Payment Status</span>
                                        <span className={selectedOrder.codFeePayment?.status === "paid" ? "text-green-400 font-semibold" : "text-yellow-300 font-semibold"}>
                                          {(selectedOrder.codFeePayment?.status || (selectedOrder.codCharge > 0 ? "pending" : "not_required")).toUpperCase()}
                                        </span>
                                      </div>
                                      {selectedOrder.codFeePayment?.razorpayPaymentId && (
                                        <div className="col-span-2">
                                          <span className="text-gray-400 block">Razorpay COD Fee Payment ID</span>
                                          <span className="text-gray-200 font-mono">
                                            {selectedOrder.codFeePayment.razorpayPaymentId}
                                            {selectedOrder.codFeePayment.verifiedAt
                                              ? ` · ${new Date(selectedOrder.codFeePayment.verifiedAt).toLocaleString()}`
                                              : ""}
                                          </span>
                                        </div>
                                      )}
                                      <div>
                                        <span className="text-gray-400 block">Remaining Delivery Balance</span>
                                        <span className="text-yellow-400 font-semibold">
                                          {formatINR(
                                            selectedOrder.deliveryPayment?.balanceAmount ??
                                              Math.max(
                                                Number(selectedOrder.totalAmount || 0) -
                                                  (selectedOrder.codFeePayment?.status === "paid"
                                                    ? Number(selectedOrder.codFeePayment?.paidAmount ?? selectedOrder.codCharge ?? 0)
                                                    : 0),
                                                0
                                              )
                                          )}
                                        </span>
                                      </div>
                                      <div>
                                        <span className="text-gray-400 block">Delivery Collection Status</span>
                                        <span className={selectedOrder.deliveryPayment?.status === "collected" ? "text-green-400 font-semibold" : "text-orange-300 font-semibold"}>
                                          {(selectedOrder.deliveryPayment?.status || (selectedOrder.paymentStatus === "paid" ? "collected" : "pending")).toUpperCase()}
                                        </span>
                                      </div>
                                      {selectedOrder.deliveryPayment?.collectedAt && (
                                        <div className="col-span-2">
                                          <span className="text-gray-400 block">Delivery Collected At</span>
                                          <span className="text-gray-200">
                                            {new Date(selectedOrder.deliveryPayment.collectedAt).toLocaleString()}
                                            {selectedOrder.deliveryPayment.collectedBy
                                              ? ` (${selectedOrder.deliveryPayment.collectedBy})`
                                              : ""}
                                          </span>
                                        </div>
                                      )}
                                      <div className="col-span-2">
                                        <span className="text-gray-400 block">Overall Payment Status</span>
                                        <span className="text-white font-semibold">
                                          {formatPaymentStatusLabel(selectedOrder.paymentStatus)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="border-t border-gray-700 pt-4">
                              <div className="flex items-center justify-between mb-3">
                                <h4 className="font-semibold text-yellow-400 flex items-center gap-2">
                                  <Truck size={16} />
                                  Shiprocket Delivery &amp; Fulfillment
                                </h4>
                                {selectedOrder.shiprocket?.status && (
                                  <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-400/15 text-yellow-300 border border-yellow-400/40">
                                    {selectedOrder.shiprocket.status}
                                  </span>
                                )}
                              </div>

                              <div className="bg-[#1a1a1a] p-3 rounded-md border border-gray-800 space-y-3 text-sm">
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                  <div>
                                    <span className="text-gray-400 block">SR Order ID</span>
                                    <span className="text-white font-mono">
                                      {selectedOrder.shiprocket?.shiprocketOrderId || "Not synced"}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-gray-400 block">Shipment ID</span>
                                    <span className="text-white font-mono">
                                      {selectedOrder.shiprocket?.shipmentId || "—"}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-gray-400 block">AWB Code</span>
                                    <span className="text-yellow-400 font-mono">
                                      {selectedOrder.shiprocket?.awbCode || "Not assigned"}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-gray-400 block">Courier</span>
                                    <span className="text-white">
                                      {selectedOrder.shiprocket?.courierName || "—"}
                                    </span>
                                  </div>
                                  {selectedOrder.shiprocket?.estimatedDeliveryDate && (
                                    <div>
                                      <span className="text-gray-400 block">Est. Delivery</span>
                                      <span className="text-green-400">
                                        {selectedOrder.shiprocket.estimatedDeliveryDate}
                                      </span>
                                    </div>
                                  )}
                                  {selectedOrder.shiprocket?.pickupScheduledDate && (
                                    <div>
                                      <span className="text-gray-400 block">Pickup Scheduled</span>
                                      <span className="text-sky-300">
                                        {selectedOrder.shiprocket.pickupScheduledDate}
                                      </span>
                                    </div>
                                  )}
                                </div>

                                {selectedOrder.shiprocket?.lastError && (
                                  <div className="p-2 rounded bg-red-900/30 border border-red-700/60 text-red-300 text-xs">
                                    Last error: {selectedOrder.shiprocket.lastError}
                                  </div>
                                )}

                                {/* Step 1: Create or Retry Shiprocket Order */}
                                {!selectedOrder.shiprocket?.shipmentId &&
                                  selectedOrder.orderStatus !== "cancelled" && (
                                    <button
                                      type="button"
                                      onClick={() => handlePushToShiprocket(selectedOrder._id)}
                                      disabled={Boolean(srLoadingAction)}
                                      className="w-full px-3 py-2 bg-yellow-400 hover:bg-yellow-300 disabled:opacity-60 text-black font-semibold rounded-md text-xs flex items-center justify-center gap-2"
                                    >
                                      <Package size={14} />
                                      {srLoadingAction === "create"
                                        ? "Syncing with Shiprocket..."
                                        : selectedOrder.shiprocket?.status === "FAILED"
                                        ? "Retry Push to Shiprocket"
                                        : "Push Order to Shiprocket"}
                                    </button>
                                  )}

                                {/* Step 2: Select Courier & Assign AWB */}
                                {selectedOrder.shiprocket?.shipmentId &&
                                  !selectedOrder.shiprocket?.awbCode &&
                                  selectedOrder.shiprocket?.status !== "CANCELLED" && (
                                    <div className="space-y-2 pt-1 border-t border-gray-800">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs text-gray-300 font-medium">
                                          Assign Courier / AWB
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleLoadOrderCouriers(selectedOrder._id)}
                                          disabled={Boolean(srLoadingAction)}
                                          className="text-xs text-yellow-400 hover:underline flex items-center gap-1"
                                        >
                                          <RefreshCw size={12} className={srLoadingAction === "couriers" ? "animate-spin" : ""} />
                                          {srLoadingAction === "couriers" ? "Loading..." : "Load Couriers"}
                                        </button>
                                      </div>

                                      {orderCouriers.length > 0 && (
                                        <select
                                          value={selectedCourierId}
                                          onChange={(e) => setSelectedCourierId(e.target.value)}
                                          className="w-full bg-[#2a2a2a] border border-gray-700 rounded-md px-2.5 py-2 text-xs text-white"
                                        >
                                          <option value="">Auto-select best courier</option>
                                          {orderCouriers.map((c) => (
                                            <option key={c.courierCompanyId} value={c.courierCompanyId}>
                                              {c.courierName} — ₹{c.rate} ({c.etd || c.mode})
                                              {c.isRecommended ? " ★" : ""}
                                            </option>
                                          ))}
                                        </select>
                                      )}

                                      <div className="grid grid-cols-2 gap-2">
                                        <button
                                          type="button"
                                          onClick={() => handleAssignAwb(selectedOrder._id, false)}
                                          disabled={Boolean(srLoadingAction)}
                                          className="px-3 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white font-semibold rounded-md text-xs"
                                        >
                                          {srLoadingAction === "awb" ? "Assigning..." : "Assign AWB"}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleAssignAwb(selectedOrder._id, true)}
                                          disabled={Boolean(srLoadingAction)}
                                          className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold rounded-md text-xs"
                                        >
                                          {srLoadingAction === "awb_pickup" ? "Processing..." : "AWB + Pickup"}
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                {/* Step 3: Post-AWB Fulfillment Actions */}
                                {selectedOrder.shiprocket?.shipmentId &&
                                  selectedOrder.shiprocket?.status !== "CANCELLED" && (
                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-800">
                                      {selectedOrder.shiprocket?.awbCode && (
                                        <button
                                          type="button"
                                          onClick={() => handleSchedulePickup(selectedOrder._id)}
                                          disabled={Boolean(srLoadingAction)}
                                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white rounded-md text-xs font-medium"
                                        >
                                          {srLoadingAction === "pickup" ? "Scheduling..." : "Schedule Pickup"}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleDownloadLabel(selectedOrder._id)}
                                        disabled={Boolean(srLoadingAction)}
                                        className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-60 text-white rounded-md text-xs font-medium flex items-center justify-center gap-1"
                                      >
                                        <FileText size={13} />
                                        {srLoadingAction === "label" ? "Generating..." : "Label PDF"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDownloadManifest(selectedOrder._id)}
                                        disabled={Boolean(srLoadingAction)}
                                        className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-60 text-white rounded-md text-xs font-medium flex items-center justify-center gap-1"
                                      >
                                        <FileText size={13} />
                                        {srLoadingAction === "manifest" ? "Generating..." : "Manifest PDF"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSyncTracking(selectedOrder._id)}
                                        disabled={Boolean(srLoadingAction)}
                                        className="px-3 py-1.5 bg-yellow-400/20 hover:bg-yellow-400/30 border border-yellow-400/40 disabled:opacity-60 text-yellow-300 rounded-md text-xs font-medium flex items-center justify-center gap-1"
                                      >
                                        <RefreshCw size={12} className={srLoadingAction === "track" ? "animate-spin" : ""} />
                                        {srLoadingAction === "track" ? "Syncing..." : "Sync Tracking"}
                                      </button>
                                      {selectedOrder.shiprocket?.trackingUrl && (
                                        <a
                                          href={selectedOrder.shiprocket.trackingUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="px-3 py-1.5 bg-emerald-900/40 hover:bg-emerald-900/60 border border-emerald-700 text-emerald-300 rounded-md text-xs font-medium flex items-center justify-center gap-1"
                                        >
                                          <ExternalLink size={12} />
                                          Track Link
                                        </a>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleCancelShiprocket(selectedOrder._id)}
                                        disabled={Boolean(srLoadingAction)}
                                        className="px-3 py-1.5 bg-red-900/50 hover:bg-red-800/70 border border-red-700 disabled:opacity-60 text-red-200 rounded-md text-xs font-medium flex items-center justify-center gap-1"
                                      >
                                        <XCircle size={13} />
                                        {srLoadingAction === "cancel_sr" ? "Cancelling..." : "Cancel Shipment"}
                                      </button>
                                    </div>
                                  )}

                                {/* Recent Tracking Scans */}
                                {selectedOrder.shiprocket?.trackingHistory?.length > 0 && (
                                  <div className="pt-2 border-t border-gray-800 space-y-1.5 max-h-36 overflow-y-auto">
                                    <div className="text-xs font-semibold text-gray-300">
                                      Recent Scans
                                    </div>
                                    {selectedOrder.shiprocket.trackingHistory.slice(0, 5).map((scan, idx) => (
                                      <div key={idx} className="text-[11px] bg-[#242424] p-2 rounded border border-gray-800">
                                        <div className="text-white font-medium">{scan.activity || scan.status}</div>
                                        <div className="text-gray-400">
                                          {scan.location ? `${scan.location} · ` : ""}
                                          {scan.date}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="border-t border-gray-700 pt-4">
                              <h4 className="font-semibold text-white mb-2">Update Status</h4>
                              {/* 🔥 COD DELIVERY BALANCE COLLECTION BUTTON */}
                              {(selectedOrder.paymentMethod || "").toUpperCase() === "COD" &&
                                selectedOrder.paymentStatus !== "paid" &&
                                selectedOrder.deliveryPayment?.status !== "collected" && (
                                  <button
                                    onClick={() => markAsPaid(selectedOrder._id)}
                                    disabled={
                                      (selectedOrder.codCharge || 0) > 0 &&
                                      selectedOrder.codFeePayment?.status === "pending"
                                    }
                                    className="w-full mb-3 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md font-semibold text-sm"
                                  >
                                    Record Delivery Collection (
                                    {formatINR(
                                      selectedOrder.deliveryPayment?.balanceAmount ??
                                        Math.max(
                                          Number(selectedOrder.totalAmount || 0) -
                                            (selectedOrder.codFeePayment?.status === "paid"
                                              ? Number(selectedOrder.codFeePayment?.paidAmount ?? selectedOrder.codCharge ?? 0)
                                              : 0),
                                          0
                                        )
                                    )}
                                    )
                                  </button>
                                )}
                              {selectedOrder?.orderStatus === "return_requested" && (
                                <div className="flex gap-3 mt-4">
                                  <button
                                    onClick={() => approveReturn(selectedOrder._id)}
                                    className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-md text-white"
                                  >
                                    Approve Return
                                  </button>

                                  <button
                                    onClick={() => rejectReturn(selectedOrder._id)}
                                    className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-md text-white"
                                  >
                                    Reject Return
                                  </button>
                                </div>
                              )}

                              <Select
                                value={selectedStatus}
                                onValueChange={setSelectedStatus}
                              >
                                <SelectTrigger className="bg-[#1a1a1a] border-gray-700 text-white">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-[#2a2a2a] border-gray-700">
                                  <SelectItem value="Pending" className="text-white hover:cursor-pointer">Pending</SelectItem>
                                  <SelectItem value="Processing" className="text-white hover:cursor-pointer">Processing</SelectItem>
                                  <SelectItem value="Shipped" className="text-white hover:cursor-pointer">Shipped</SelectItem>
                                  <SelectItem value="Delivered" className="text-white hover:cursor-pointer">Delivered</SelectItem>
                                  <SelectItem value="Cancelled" className="text-white hover:cursor-pointer">Cancelled</SelectItem>
                                  <SelectItem value="Returned" className="text-white hover:cursor-pointer">Returned</SelectItem>
                                </SelectContent>
                              </Select>
                              <button
                                onClick={() => updateOrderStatus(selectedOrder._id, selectedStatus)}
                                className="w-full px-4 py-2 mt-3 bg-yellow-400 hover:bg-yellow-300 text-black font-semibold rounded-md transition-colors"
                              >
                                Apply Status
                              </button>
                            </div>

                            <button
                              onClick={() => downloadInvoice(selectedOrder._id)}
                              className="flex items-center gap-2 px-4 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-semibold rounded-md transition-colors w-full justify-center mt-3"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5" />
                                <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708z" />
                              </svg>
                              Download Invoice
                            </button>
                          </div>
                        )}
                      </DialogContent>
                    </Dialog>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <AdminPagination
            currentPage={currentPage}
            totalItems={filteredOrders.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={setItemsPerPage}
            itemLabel="orders"
          />
        </div>
      </div>
    </div>
  );
}
