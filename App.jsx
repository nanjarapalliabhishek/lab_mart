
import { useState } from "react";
import {
  LayoutDashboard,
  Package,
  ClipboardList,
  Settings,
  Search,
  Bell,
  Plus,
  FlaskConical,
  Menu,
  X,
  CheckCircle,
  Clock,
  ShoppingCart,
  ArrowRight,
  Users,
} from "lucide-react";
import "./App.css";

const initialProducts = [
  { id: 1, name: "Digital Multimeter", category: "Electronics", price: 1200, stock: 24 },
  { id: 2, name: "Laboratory Beaker Set", category: "Chemistry", price: 850, stock: 40 },
  { id: 3, name: "Compound Microscope", category: "Biology", price: 8500, stock: 8 },
  { id: 4, name: "Arduino Uno", category: "Electronics", price: 650, stock: 35 },
  { id: 5, name: "Safety Gloves", category: "Safety", price: 250, stock: 100 },
  { id: 6, name: "Soldering Kit", category: "Electronics", price: 1500, stock: 15 },
];

const initialRequests = [
  { id: "LM001", product: "Digital Multimeter", quantity: 2, department: "ECE", status: "Pending HOD Approval" },
  { id: "LM002", product: "Laboratory Beaker Set", quantity: 5, department: "Chemistry", status: "Pending Admin Approval" },
  { id: "LM003", product: "Arduino Uno", quantity: 3, department: "CSE", status: "Approved" },
];

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [requests, setRequests] = useState(initialRequests);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [form, setForm] = useState({
    product: "",
    quantity: 1,
    purpose: "",
    department: "",
  });

  const totalRequests = requests.length;
  const pendingRequests = requests.filter(
    (r) => r.status.includes("Pending")
  ).length;
  const approvedRequests = requests.filter(
    (r) => r.status === "Approved"
  ).length;

  const filteredProducts = initialProducts.filter((product) =>
    `${product.name} ${product.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  function submitRequest(e) {
    e.preventDefault();

    if (!form.product || !form.department || !form.purpose.trim()) {
      alert("Please complete all fields.");
      return;
    }

    const newRequest = {
      id: `LM${String(Date.now()).slice(-5)}`,
      product: form.product,
      quantity: Number(form.quantity),
      department: form.department,
      purpose: form.purpose,
      status: "Pending HOD Approval",
    };

    setRequests((current) => [newRequest, ...current]);
    setForm({ product: "", quantity: 1, purpose: "", department: "" });
    setShowModal(false);
    setActivePage("Requests");
  }

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Products", icon: Package },
    { name: "Requests", icon: ClipboardList },
    { name: "Settings", icon: Settings },
  ];

  return (
    <div className="app-layout">
      {sidebarOpen && (
        <div className="mobile-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon"><FlaskConical size={24} /></div>
          <div><h2>LabMart</h2><span>University Procurement</span></div>
          <button className="mobile-close" onClick={() => setSidebarOpen(false)}><X /></button>
        </div>

        <div className="nav-label">MAIN MENU</div>
        <nav>
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${activePage === name ? "active" : ""}`}
              onClick={() => { setActivePage(name); setSidebarOpen(false); }}
            >
              <Icon size={19} />
              <span>{name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Users size={20} /></div>
            <strong>Need assistance?</strong>
            <p>Contact your department administrator for procurement support.</p>
          </div>
          <div className="profile">
            <div className="avatar">FA</div>
            <div><strong>Faculty Account</strong><span>Faculty / Lab Assistant</span></div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="menu-button" onClick={() => setSidebarOpen(true)}><Menu /></button>
          <div className="breadcrumb">LabMart <span>/</span> {activePage}</div>
          <div className="topbar-right">
            <button className="icon-button"><Bell size={20} /></button>
            <div className="avatar">FA</div>
          </div>
        </header>

        <div className="page-content">
          {activePage === "Dashboard" && (
            <>
              <div className="page-heading">
                <div><h1>Dashboard</h1><p>Welcome back! Here's your laboratory procurement overview.</p></div>
                <button className="primary-button" onClick={() => setShowModal(true)}><Plus size={18} /> New Purchase Request</button>
              </div>

              <section className="stats-grid">
                <Stat title="Total Requests" value={totalRequests} icon={ClipboardList} color="blue" note="All submitted requests" />
                <Stat title="Pending Requests" value={pendingRequests} icon={Clock} color="orange" note="Awaiting approval" />
                <Stat title="Approved Requests" value={approvedRequests} icon={CheckCircle} color="green" note="Successfully approved" />
                <Stat title="Available Products" value={initialProducts.length} icon={Package} color="purple" note="In product catalogue" />
              </section>

              <section className="content-grid">
                <div className="panel requests-panel">
                  <div className="panel-heading"><div><h3>Recent Purchase Requests</h3><p>Track your latest procurement requests.</p></div><button className="text-button" onClick={() => setActivePage("Requests")}>View all <ArrowRight size={15} /></button></div>
                  <RequestTable requests={requests.slice(0, 5)} />
                </div>
                <div className="panel quick-panel">
                  <div className="panel-heading"><div><h3>Quick Actions</h3><p>Common procurement tasks.</p></div></div>
                  <button className="quick-action" onClick={() => setActivePage("Products")}><span className="quick-icon blue-bg"><Package /></span><span><strong>Browse Products</strong><small>Explore laboratory supplies</small></span><ArrowRight size={17} /></button>
                  <button className="quick-action" onClick={() => setShowModal(true)}><span className="quick-icon green-bg"><ShoppingCart /></span><span><strong>Request Purchase</strong><small>Submit a new request</small></span><ArrowRight size={17} /></button>
                  <button className="quick-action" onClick={() => setActivePage("Requests")}><span className="quick-icon purple-bg"><ClipboardList /></span><span><strong>Track Requests</strong><small>Check approval progress</small></span><ArrowRight size={17} /></button>
                </div>
              </section>

              <div className="workflow-note"><CheckCircle size={20} /><div><strong>Approval workflow</strong><p>Every purchase request must first be approved by the HOD and then by the Admin. No online payment is required.</p></div></div>
            </>
          )}

          {activePage === "Products" && (
            <>
              <div className="page-heading"><div><h1>Product Catalogue</h1><p>Browse available laboratory equipment and supplies.</p></div><button className="primary-button" onClick={() => setShowModal(true)}><Plus size={18} /> New Request</button></div>
              <div className="search-box"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products or categories..." /></div>
              <section className="product-grid">
                {filteredProducts.map((product) => (
                  <div className="product-card" key={product.id}>
                    <div className="product-image"><FlaskConical size={38} /></div>
                    <div className="product-info"><span className="category-tag">{product.category}</span><h3>{product.name}</h3><p>Available stock: {product.stock}</p><div className="product-bottom"><strong>₹{product.price.toLocaleString("en-IN")}</strong><button className="small-primary" onClick={() => { setForm((f) => ({ ...f, product: product.name })); setShowModal(true); }}>Request</button></div></div>
                  </div>
                ))}
                {filteredProducts.length === 0 && <p>No products found.</p>}
              </section>
            </>
          )}

          {activePage === "Requests" && (
            <>
              <div className="page-heading"><div><h1>Purchase Requests</h1><p>Monitor the status of your laboratory purchase requests.</p></div><button className="primary-button" onClick={() => setShowModal(true)}><Plus size={18} /> New Request</button></div>
              <div className="panel"><RequestTable requests={requests} showDepartment /></div>
              <div className="workflow-note"><Clock size={20} /><div><strong>Two-level approval process</strong><p>Pending HOD Approval → Pending Admin Approval → Approved. Requests are not sent for purchase until both approvals are complete.</p></div></div>
            </>
          )}

          {activePage === "Settings" && (
            <><div className="page-heading"><div><h1>Settings</h1><p>Account and application information.</p></div></div><div className="panel settings-panel"><h3>Account Details</h3><p><strong>Account type:</strong> Faculty / Lab Assistant</p><p><strong>Application:</strong> LabMart University Procurement</p><p><strong>Payment method:</strong> Purchase request only. No online payment.</p></div></>
          )}
        </div>
      </main>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="request-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading"><div><h2>New Purchase Request</h2><p>Enter the details of your laboratory requirement.</p></div><button className="icon-button" onClick={() => setShowModal(false)}><X /></button></div>
            <form onSubmit={submitRequest}>
              <label>Product</label>
              <select required value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })}><option value="">Select a product</option>{initialProducts.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}</select>
              <label>Department</label>
              <input required placeholder="e.g. Computer Science" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
              <label>Quantity</label>
              <input required type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
              <label>Purpose / Justification</label>
              <textarea required rows="3" placeholder="Explain why this item is required..." value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
              <div className="approval-info"><Clock size={17} /><span>This request will first go to your HOD for approval, followed by Admin approval.</span></div>
              <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowModal(false)}>Cancel</button><button type="submit" className="primary-button">Submit Request</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ title, value, icon: Icon, color, note }) {
  return <div className="stat-card"><div className={`stat-icon ${color}`}><Icon size={22} /></div><div><p>{title}</p><h2>{value}</h2><small>{note}</small></div></div>;
}

function RequestTable({ requests, showDepartment = false }) {
  return (
    <div className="table-wrap">
      <table><thead><tr><th>Request ID</th><th>Product</th><th>Quantity</th>{showDepartment && <th>Department</th>}<th>Status</th></tr></thead>
        <tbody>{requests.map((r) => <tr key={r.id}><td className="request-id">{r.id}</td><td>{r.product}</td><td>{r.quantity}</td>{showDepartment && <td>{r.department}</td>}<td><span className={`status ${r.status === "Approved" ? "approved" : r.status.includes("Admin") ? "admin" : "pending"}`}>{r.status}</span></td></tr>)}
          {requests.length === 0 && <tr><td colSpan={showDepartment ? 5 : 4}>No requests yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default App;
