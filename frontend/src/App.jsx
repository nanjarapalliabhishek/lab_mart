import { useEffect, useMemo, useState } from 'react'
import {
  Activity, AlertCircle, ArrowDownRight, ArrowUpRight, Bell,
  Boxes, Check, CheckCircle2, ChevronDown, ClipboardList,
  Clock3, FlaskConical, LayoutDashboard, LogOut, Menu,
  Package, Plus, Search, Settings, ShieldCheck, ShoppingCart,
  TrendingUp, Users, X, XCircle
} from 'lucide-react'
import './App.css'

const API = 'http://127.0.0.1:5000/api'

const demoAccounts = [
  { role: 'Admin', email: 'admin@labmart.edu', password: 'Admin@123' },
  { role: 'HOD', email: 'hod@labmart.edu', password: 'Hod@123' },
  { role: 'Faculty', email: 'faculty@labmart.edu', password: 'Faculty@123' },
  { role: 'Lab Assistant', email: 'labassistant@labmart.edu', password: 'Lab@123' },
]

const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
}).format(Number(value || 0))

function App() {
  const [token, setToken] = useState(localStorage.getItem('labmart_token') || '')
  const [user, setUser] = useState(null)
  const [products, setProducts] = useState([])
  const [requests, setRequests] = useState([])
  const [page, setPage] = useState('Dashboard')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [email, setEmail] = useState('faculty@labmart.edu')
  const [password, setPassword] = useState('Faculty@123')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])
  const [purpose, setPurpose] = useState('')
  const [showCart, setShowCart] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [busyId, setBusyId] = useState(null)

  async function api(path, options = {}) {
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || 'Something went wrong.')
    return data
  }

  async function loadWorkspace(authToken = token) {
    const headers = { Authorization: `Bearer ${authToken}` }
    const [meResponse, productResponse, requestResponse] = await Promise.all([
      fetch(`${API}/auth/me`, { headers }),
      fetch(`${API}/products`),
      fetch(`${API}/requests`, { headers }),
    ])

    const meData = await meResponse.json()
    const productData = await productResponse.json()
    const requestData = await requestResponse.json()

    if (!meResponse.ok) throw new Error(meData.message || 'Session expired.')
    if (!productResponse.ok) throw new Error(productData.message || 'Could not load products.')
    if (!requestResponse.ok) throw new Error(requestData.message || 'Could not load requests.')

    setUser(meData.user)
    setProducts(productData.products || [])
    setRequests(requestData.requests || [])
  }

  useEffect(() => {
    if (!token) return
    loadWorkspace(token).catch(err => {
      setError(err.message)
      localStorage.removeItem('labmart_token')
      setToken('')
      setUser(null)
    })
    // Initial session restoration only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleLogin(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Login failed.')
      localStorage.setItem('labmart_token', data.access_token)
      setToken(data.access_token)
      setUser(data.user)
      await loadWorkspace(data.access_token)
      setMessage(`Welcome to LabMart, ${data.user.name}.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem('labmart_token')
    setToken('')
    setUser(null)
    setProducts([])
    setRequests([])
    setCart([])
    setPage('Dashboard')
    setMessage('')
    setError('')
  }

  async function refreshData() {
    await loadWorkspace()
  }

  function addToCart(product) {
    setCart(current => {
      const found = current.find(item => item.id === product.id)
      if (found) {
        return current.map(item =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        )
      }
      return [...current, { ...product, quantity: 1 }]
    })
    setMessage(`${product.name} added to request cart.`)
  }

  function changeQuantity(productId, amount) {
    setCart(current => current
      .map(item => item.id === productId
        ? { ...item, quantity: item.quantity + amount }
        : item)
      .filter(item => item.quantity > 0))
  }

  async function submitRequest(event) {
    event.preventDefault()
    if (!purpose.trim()) {
      setError('Please enter the purpose of this purchase.')
      return
    }
    if (!cart.length) {
      setError('Add at least one product to your request.')
      return
    }

    setLoading(true)
    setError('')
    try {
      const data = await api('/requests', {
        method: 'POST',
        body: JSON.stringify({
          purpose,
          items: cart.map(item => ({
            product_id: item.id,
            quantity: item.quantity,
          })),
        }),
      })
      setCart([])
      setPurpose('')
      setShowCart(false)
      setPage('Requests')
      setMessage(data.message || 'Purchase request submitted.')
      await refreshData()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function decideRequest(requestId, decision) {
    const comments = window.prompt(`Optional comments for ${decision}:`) || ''
    const endpoint = user.role === 'HOD'
      ? `/requests/${requestId}/hod-decision`
      : `/requests/${requestId}/admin-decision`

    setBusyId(requestId)
    setError('')
    try {
      const data = await api(endpoint, {
        method: 'POST',
        body: JSON.stringify({ decision, comments }),
      })
      setMessage(data.message)
      await refreshData()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const filteredProducts = useMemo(() => {
    const term = search.toLowerCase()
    return products.filter(product =>
      `${product.name} ${product.category || ''} ${product.description || ''}`
        .toLowerCase().includes(term)
    )
  }, [products, search])

  const pendingHod = requests.filter(item => item.status === 'Pending HOD').length
  const pendingAdmin = requests.filter(item => item.status === 'Pending Admin').length
  const approved = requests.filter(item => item.status === 'Approved').length
  const totalValue = requests.reduce((sum, item) => sum + Number(item.total || 0), 0)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  const navItems = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Products', icon: Boxes },
    { name: 'Requests', icon: ClipboardList },
    ...(user?.role === 'HOD' || user?.role === 'Admin'
      ? [{ name: 'Approvals', icon: ShieldCheck }]
      : []),
  ]

  const visibleRequests = page === 'Approvals'
    ? requests.filter(item =>
        user?.role === 'HOD'
          ? item.status === 'Pending HOD'
          : item.status === 'Pending Admin'
      )
    : requests

  if (!token || !user) {
    return (
      <div className="login-page">
        <div className="login-decoration decoration-one" />
        <div className="login-decoration decoration-two" />
        <section className="login-card">
          <div className="brand login-brand">
            <div className="brand-mark"><FlaskConical size={25} /></div>
            <div>
              <strong>LabMart</strong>
              <span>LABORATORY PROCUREMENT</span>
            </div>
          </div>
          <div className="login-heading">
            <span className="eyebrow">WELCOME BACK</span>
            <h1>Sign in to your workspace</h1>
            <p>Manage laboratory purchases, requests and approvals in one place.</p>
          </div>
          {error && <div className="alert alert-error"><AlertCircle size={17} />{error}</div>}
          <form onSubmit={handleLogin} className="login-form">
            <label>Email address</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@labmart.edu" required />
            <label>Password</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required />
            <button className="primary-button login-button" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'} <span>→</span>
            </button>
          </form>
          <div className="demo-box">
            <strong>Demo accounts</strong>
            <div className="demo-grid">
              {demoAccounts.map(account => (
                <button key={account.role} type="button" onClick={() => {
                  setEmail(account.email)
                  setPassword(account.password)
                  setError('')
                }}>
                  <span>{account.role}</span><small>Use demo login</small>
                </button>
              ))}
            </div>
          </div>
          <p className="login-footnote">LabMart · University Laboratory Purchasing Portal</p>
        </section>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand sidebar-brand">
          <div className="brand-mark"><FlaskConical size={24} /></div>
          <div><strong>LabMart</strong><span>PROCUREMENT PORTAL</span></div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)}><X /></button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav">
          {navItems.map(item => {
            const Icon = item.icon
            return (
              <button key={item.name}
                className={page === item.name ? 'nav-link active' : 'nav-link'}
                onClick={() => { setPage(item.name); setMobileMenu(false) }}>
                <Icon size={19} /><span>{item.name}</span>
                {item.name === 'Approvals' && (pendingHod + pendingAdmin) > 0 &&
                  <b className="nav-count">{user.role === 'HOD' ? pendingHod : pendingAdmin}</b>}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Activity size={18} /></div>
            <strong>Need assistance?</strong>
            <p>Contact your department administrator for procurement support.</p>
          </div>
          <button className="nav-link muted-link"><Settings size={18} /><span>Settings</span></button>
          <button className="nav-link muted-link" onClick={logout}><LogOut size={18} /><span>Sign out</span></button>
          <div className="sidebar-version">LABMART PORTAL · LOCAL DEVELOPMENT</div>
        </div>
      </aside>

      {mobileMenu && <div className="mobile-overlay" onClick={() => setMobileMenu(false)} />}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-button" onClick={() => setMobileMenu(true)}><Menu /></button>
            <div className="breadcrumb">Workspace <span>/</span> <strong>{page}</strong></div>
          </div>
          <div className="topbar-right">
            <button className="icon-button notification-button" title="Notifications"><Bell size={19} /><i /></button>
            <div className="user-profile">
              <div className="avatar">{user.name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}</div>
              <div className="user-info"><strong>{user.name}</strong><span>{user.role}</span></div>
              <ChevronDown size={16} className="profile-chevron" />
            </div>
          </div>
        </header>

        <div className="content-area">
          {message && <div className="alert alert-success"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage('')}><X size={15} /></button></div>}
          {error && <div className="alert alert-error"><AlertCircle size={17} />{error}<button onClick={() => setError('')}><X size={15} /></button></div>}

          {page === 'Dashboard' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">OVERVIEW</span>
                  <h1>Good day, {user.name.split(' ')[0]} <span className="wave">✦</span></h1>
                  <p>Here is what's happening with your laboratory procurement today.</p>
                </div>
                <button className="primary-button" onClick={() => setPage('Products')}><Plus size={18} /> New purchase request</button>
              </div>

              <section className="stats-grid">
                <StatCard title="Total requests" value={requests.length} note="Requests visible to your account" icon={ClipboardList} tone="blue" />
                <StatCard title="Awaiting HOD" value={pendingHod} note="Pending department review" icon={Clock3} tone="amber" />
                <StatCard title="Awaiting Admin" value={pendingAdmin} note="Pending final approval" icon={ShieldCheck} tone="violet" />
                <StatCard title="Approved requests" value={approved} note="Final approval completed" icon={CheckCircle2} tone="green" />
              </section>

              <section className="dashboard-grid">
                <div className="panel recent-panel">
                  <div className="panel-heading">
                    <div><h2>Recent purchase requests</h2><p>Latest procurement activity</p></div>
                    <button className="text-button" onClick={() => setPage('Requests')}>View all <span>→</span></button>
                  </div>
                  <RequestTable requests={requests.slice(0, 5)} />
                </div>
                <div className="panel summary-panel">
                  <div className="panel-heading"><div><h2>Procurement summary</h2><p>Overview of request value</p></div></div>
                  <div className="summary-total">{money(totalValue)}</div>
                  <span className="summary-caption">Total value of your visible requests</span>
                  <div className="summary-divider" />
                  <div className="summary-row"><span><i className="dot dot-blue" /> Pending HOD</span><strong>{pendingHod}</strong></div>
                  <div className="summary-row"><span><i className="dot dot-violet" /> Pending Admin</span><strong>{pendingAdmin}</strong></div>
                  <div className="summary-row"><span><i className="dot dot-green" /> Approved</span><strong>{approved}</strong></div>
                  <div className="summary-footer"><TrendingUp size={16} /> Approval workflow is active</div>
                </div>
              </section>

              <section className="panel quick-panel">
                <div className="panel-heading"><div><h2>Quick actions</h2><p>Common tasks for your workspace</p></div></div>
                <div className="quick-actions">
                  <button onClick={() => setPage('Products')}><span className="quick-icon quick-blue"><ShoppingCart /></span><span><strong>Browse products</strong><small>Explore laboratory supplies</small></span><span className="quick-arrow">→</span></button>
                  <button onClick={() => setPage('Requests')}><span className="quick-icon quick-purple"><ClipboardList /></span><span><strong>Track requests</strong><small>Check your request status</small></span><span className="quick-arrow">→</span></button>
                  {(user.role === 'HOD' || user.role === 'Admin') && <button onClick={() => setPage('Approvals')}><span className="quick-icon quick-green"><ShieldCheck /></span><span><strong>Review approvals</strong><small>Process pending requests</small></span><span className="quick-arrow">→</span></button>}
                </div>
              </section>
            </>
          )}

          {page === 'Products' && (
            <>
              <div className="page-heading">
                <div><span className="eyebrow">CATALOG</span><h1>Laboratory products</h1><p>Browse available equipment and supplies for your department.</p></div>
                <button className="primary-button cart-button" onClick={() => setShowCart(true)}><ShoppingCart size={18} /> Request cart <b>{cartCount}</b></button>
              </div>
              <div className="catalog-toolbar">
                <div className="search-box"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products, categories..." /></div>
                <span className="results-count">{filteredProducts.length} products available</span>
              </div>
              <div className="product-grid">
                {filteredProducts.map((product, index) => (
                  <article className="product-card" key={product.id}>
                    <div className={`product-visual visual-${index % 5}`}><Package size={38} /><span>{product.category || 'Laboratory supply'}</span></div>
                    <div className="product-details">
                      <span className="product-category">{product.category || 'General'}</span>
                      <h3>{product.name}</h3>
                      <p>{product.description || 'Laboratory equipment and supply.'}</p>
                      <div className="product-meta"><span>Stock: <strong>{product.stock}</strong></span><span>Per {product.unit || 'Piece'}</span></div>
                      <div className="product-buy-row"><strong>{money(product.price)}</strong><button onClick={() => addToCart(product)}><Plus size={16} /> Add</button></div>
                    </div>
                  </article>
                ))}
                {!filteredProducts.length && <div className="empty-state"><Package size={35} /><strong>No products found</strong><p>Try a different search term.</p></div>}
              </div>
            </>
          )}

          {(page === 'Requests' || page === 'Approvals') && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">{page === 'Approvals' ? 'REVIEW WORKSPACE' : 'PROCUREMENT'}</span>
                  <h1>{page === 'Approvals' ? 'Approval queue' : 'Purchase requests'}</h1>
                  <p>{page === 'Approvals' ? 'Review and process requests awaiting your decision.' : 'View and track your department purchase requests.'}</p>
                </div>
                {page === 'Requests' && (user.role === 'Faculty' || user.role === 'Lab Assistant') &&
                  <button className="primary-button" onClick={() => setPage('Products')}><Plus size={18} /> New request</button>}
              </div>
              {page === 'Approvals' && <div className="approval-note"><ShieldCheck size={19} /><span>You are signed in as <strong>{user.role}</strong>. Requests shown here are awaiting your review.</span></div>}
              <div className="panel requests-panel">
                <div className="panel-heading"><div><h2>{page === 'Approvals' ? 'Requests awaiting review' : 'All requests'}</h2><p>{visibleRequests.length} records found</p></div><button className="icon-button" onClick={() => refreshData()} title="Refresh"><Activity size={18} /></button></div>
                {visibleRequests.length ? (
                  <div className="request-list">
                    {visibleRequests.map(item => (
                      <article className="request-card" key={item.id}>
                        <div className="request-main">
                          <div className="request-icon"><ClipboardList size={21} /></div>
                          <div className="request-info">
                            <div className="request-title-row"><strong>{item.request_number}</strong><StatusBadge status={item.status} /></div>
                            <p>{item.purpose}</p>
                            <div className="request-meta"><span><Users size={14} /> {item.requester_name || 'Requester'}</span><span><Package size={14} /> {item.items?.length || 0} item types</span><span>{item.created_at ? new Date(item.created_at).toLocaleDateString('en-IN') : 'Date unavailable'}</span></div>
                          </div>
                        </div>
                        <div className="request-side"><strong>{money(item.total)}</strong>
                          {page === 'Approvals' && (
                            <div className="decision-buttons">
                              <button disabled={busyId === item.id} className="approve-button" onClick={() => decideRequest(item.id, 'approve')}><Check size={15} /> Approve</button>
                              <button disabled={busyId === item.id} className="reject-button" onClick={() => decideRequest(item.id, 'reject')}><X size={15} /> Reject</button>
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <div className="empty-state"><ClipboardList size={36} /><strong>{page === 'Approvals' ? 'No pending approvals' : 'No purchase requests yet'}</strong><p>{page === 'Approvals' ? 'New requests will appear here when they need your review.' : 'Your submitted purchase requests will appear here.'}</p></div>}
              </div>
            </>
          )}
        </div>
        <footer className="app-footer"><span>© 2026 LabMart · University Procurement System</span><span><i className="online-dot" /> System connected</span></footer>
      </main>

      {showCart && (
        <div className="modal-backdrop" onClick={() => setShowCart(false)}>
          <section className="cart-modal" onClick={event => event.stopPropagation()}>
            <div className="modal-heading"><div><span className="eyebrow">PURCHASE REQUEST</span><h2>Your request cart</h2></div><button className="icon-button" onClick={() => setShowCart(false)}><X /></button></div>
            {cart.length ? (
              <form onSubmit={submitRequest}>
                <div className="cart-items">
                  {cart.map(item => (
                    <div className="cart-item" key={item.id}>
                      <div className="cart-product-icon"><Package size={20} /></div>
                      <div className="cart-product-name"><strong>{item.name}</strong><span>{money(item.price)} / {item.unit}</span></div>
                      <div className="quantity-control"><button type="button" onClick={() => changeQuantity(item.id, -1)}>−</button><strong>{item.quantity}</strong><button type="button" onClick={() => changeQuantity(item.id, 1)}>+</button></div>
                      <strong className="cart-subtotal">{money(item.price * item.quantity)}</strong>
                    </div>
                  ))}
                </div>
                <label className="form-label">Purpose of purchase</label>
                <textarea value={purpose} onChange={e => setPurpose(e.target.value)} placeholder="Explain why these items are required..." rows="3" required />
                <div className="cart-total"><span>Estimated total</span><strong>{money(cart.reduce((sum, item) => sum + item.price * item.quantity, 0))}</strong></div>
                <p className="cart-disclaimer">This submits a purchase request for approval. No online payment will be collected.</p>
                <button className="primary-button submit-request-button" disabled={loading}>{loading ? 'Submitting...' : 'Submit for HOD approval'}</button>
              </form>
            ) : <div className="empty-state"><ShoppingCart size={36} /><strong>Your cart is empty</strong><p>Add products from the catalog to create a request.</p><button className="primary-button" onClick={() => { setShowCart(false); setPage('Products') }}>Browse products</button></div>}
          </section>
        </div>
      )}
    </div>
  )
}

function StatCard({ title, value, note, icon: Icon, tone }) {
  return (
    <article className="stat-card">
      <div className="stat-top"><span>{title}</span><div className={`stat-icon ${tone}`}><Icon size={19} /></div></div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
    </article>
  )
}

function StatusBadge({ status }) {
  let className = 'status-pending'
  if (status === 'Approved') className = 'status-approved'
  if (status?.startsWith('Rejected')) className = 'status-rejected'
  if (status === 'Pending Admin') className = 'status-admin'
  return <span className={`status-badge ${className}`}>{status}</span>
}

function RequestTable({ requests }) {
  if (!requests.length) {
    return <div className="empty-table">No purchase requests to display yet.</div>
  }
  return (
    <div className="table-wrap">
      <table className="request-table">
        <thead><tr><th>REQUEST ID</th><th>REQUESTER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
        <tbody>
          {requests.map(item => (
            <tr key={item.id}>
              <td><strong>{item.request_number}</strong></td>
              <td>{item.requester_name || '—'}</td>
              <td>{item.created_at ? new Date(item.created_at).toLocaleDateString('en-IN') : '—'}</td>
              <td><strong>{money(item.total)}</strong></td>
              <td><StatusBadge status={item.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default App
