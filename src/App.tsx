
import { useEffect, useState } from "react";
import {
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import "./App.css";

type OrderStatus =
  | "Pending"
  | "Confirmed"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled";

type Order = {
  id: string;
  customerName?: string;
  mobile?: string;
  email?: string;
  city?: string;
  totalAmount?: number;
  status?: OrderStatus;
  createdAt?: { toDate: () => Date };
  items?: {
    productName: string;
    quantity: number;
    subtotal: number;
  }[];
};

const orderStatuses: OrderStatus[] = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
];

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [updatingOrderId, setUpdatingOrderId] = useState("");

  useEffect(() => {
    if (!isAdmin) return;

    const ordersQuery = query(
      collection(db, "orders"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const orderList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })) as Order[];

        setOrders(orderList);
      },
      (error) => {
        console.error("Orders error:", error);
        setMessage("Unable to load orders. Check Firestore permissions.");
      }
    );

    return () => unsubscribe();
  }, [isAdmin]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      const userDoc = await getDoc(
        doc(db, "users", result.user.uid)
      );

      if (userDoc.exists() && userDoc.data().role === "admin") {
        setIsAdmin(true);
      } else {
        await signOut(auth);
        setMessage("You do not have admin permission.");
      }
    } catch (error) {
      console.error(error);
      setMessage("Login failed. Check your email and password.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setIsAdmin(false);
    setOrders([]);
    setMessage("");
  };

  const handleStatusChange = async (
    orderId: string,
    newStatus: OrderStatus
  ) => {
    setUpdatingOrderId(orderId);
    setMessage("");

    try {
      await updateDoc(doc(db, "orders", orderId), {
        status: newStatus,
      });

      setMessage(`Order status updated to ${newStatus}.`);
    } catch (error) {
      console.error("Status update error:", error);
      setMessage("Unable to update status. Please check permissions.");
    } finally {
      setUpdatingOrderId("");
    }
  };

  if (isAdmin) {
    return (
      <div className="dashboard">
        <header className="dashboard-header">
          <h1>Califnco Water</h1>
          <button onClick={handleLogout}>Logout</button>
        </header>

        <main className="dashboard-content">
          <h2>Admin Dashboard</h2>
          <p>Live customer orders</p>

         <div className="stats-grid">
  <div className="stats-card">
    <h3>Total Orders</h3>
    <h1>{orders.length}</h1>
  </div>

  <div className="stats-card pending">
    <h3>Pending</h3>
    <h1>{orders.filter((o) => o.status === "Pending").length}</h1>
  </div>

  <div className="stats-card confirmed">
    <h3>Confirmed</h3>
    <h1>{orders.filter((o) => o.status === "Confirmed").length}</h1>
  </div>

  <div className="stats-card processing">
    <h3>Processing</h3>
    <h1>{orders.filter((o) => o.status === "Processing").length}</h1>
  </div>

  <div className="stats-card delivered">
    <h3>Delivered</h3>
    <h1>{orders.filter((o) => o.status === "Delivered").length}</h1>
  </div>
</div>

          {message && <p className="message">{message}</p>}

          <h2>Recent Orders</h2>

          {orders.length === 0 ? (
            <p>No customer orders found.</p>
          ) : (
            <div className="orders-list">
              {orders.map((order) => (
                <div className="order-card" key={order.id}>
                  <h3>Order ID: {order.id}</h3>

                  <p>
                    <strong>Customer:</strong>{" "}
                    {order.customerName || "N/A"}
                  </p>

                  <p>
                    <strong>Mobile:</strong> {order.mobile || "N/A"}
                  </p>

                  <p>
                    <strong>Email:</strong> {order.email || "N/A"}
                  </p>

                  <p>
                    <strong>City:</strong> {order.city || "N/A"}
                  </p>

                  <p>
                    <strong>Total:</strong> ₹
                    {order.totalAmount?.toLocaleString("en-IN") ?? 0}
                  </p>

                  <p>
                    <strong>Current Status:</strong>{" "}
                    {order.status || "Pending"}
                  </p>

                  <div className="status-control">
                    <label htmlFor={`status-${order.id}`}>
                      Update Order Status:
                    </label>

                    <select
                      id={`status-${order.id}`}
                      value={order.status || "Pending"}
                      disabled={updatingOrderId === order.id}
                      onChange={(e) =>
                        handleStatusChange(
                          order.id,
                          e.target.value as OrderStatus
                        )
                      }
                    >
                      {orderStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    {updatingOrderId === order.id && (
                      <span>Updating...</span>
                    )}
                  </div>

                  <p>
                    <strong>Date:</strong>{" "}
                    {order.createdAt
                      ? order.createdAt.toDate().toLocaleString()
                      : "Processing"}
                  </p>

                  <strong>Products:</strong>
                  <ul>
                    {order.items?.map((item, index) => (
                      <li key={index}>
                        {item.productName} × {item.quantity}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="login-container">
      <form className="login-card" onSubmit={handleLogin}>
        <h1>Califnco Water</h1>
        <h2>Admin Login</h2>

        <label>Email Address</label>
        <input
          type="email"
          placeholder="Enter admin email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label>Password</label>
        <input
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Login"}
        </button>

        {message && <p className="message">{message}</p>}
      </form>
    </div>
  );
}

export default App;
