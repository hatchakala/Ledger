import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Icon, categoryIcon } from './icons';
import { request, save, remove } from './api';
import { today, monthPeriod, presetPeriod, samePeriod, dateLabel, periodLabel, dayNumber, dayString, periodQuery } from './period';
import './styles.css';

const colors = ['mint', 'peach', 'lavender', 'blue', 'rose', 'sand'];
const colorFor = id => colors[(Number(id) - 1) % colors.length] || 'mint';

function App() {
  const [page, setPage] = useState('Overview');
  const [period, setPeriod] = useState(() => monthPeriod());
  const [previousPeriod, setPreviousPeriod] = useState(null);
  const [currency, setCurrency] = useState(() => localStorage.getItem('ledger-currency') || 'USD');
  const [data, setData] = useState({ categories: [], expenses: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      request('/categories'),
      request('/expenses?' + periodQuery(period)),
      request('/summary?' + periodQuery(period)),
    ]).then(([categories, expenses, summary]) => {
      if (active) setData({ categories, expenses, summary });
    }).catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [period, revision]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const money = value => new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value || 0);
  const categoryMap = useMemo(() => Object.fromEntries(data.categories.map(c => [c.id, c])), [data.categories]);
  const filtered = data.expenses.filter(e =>
    (!categoryFilter || String(e.category_id) === categoryFilter) &&
    (e.description + ' ' + (categoryMap[e.category_id]?.name || '')).toLowerCase().includes(search.toLowerCase())
  );
  const refresh = message => { setRevision(r => r + 1); setModal(null); setToast(message); };
  const navigate = target => { setPage(target); setSearch(''); setCategoryFilter(''); };
  const newExpense = () => setModal({ type: data.categories.length ? 'expense' : 'firstCategory' });
  const onSaved = (message, expenseDate) => {
    if (expenseDate && (expenseDate < period.start || expenseDate > period.end)) {
      setPreviousPeriod(null);
      setPeriod(monthPeriod(expenseDate));
    }
    refresh(message);
  };
  const applyPeriod = next => { setPreviousPeriod(null); setPeriod(next); };
  const openMonth = month => {
    const selected = monthPeriod(month + '-01');
    setPreviousPeriod(period);
    setPeriod({ start: selected.start < period.start ? period.start : selected.start,
      end: selected.end > period.end ? period.end : selected.end });
  };
  const restorePeriod = () => {
    if (previousPeriod) setPeriod(previousPeriod);
    setPreviousPeriod(null);
  };
  const nav = [['Overview', 'grid'], ['Transactions', 'list'], ['Budgets', 'target']];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Icon name="layers" size={26}/></span><span>Ledger<span className="brand-dot">.</span></span></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="nav">
        {nav.map(([name, icon]) => <button key={name} aria-label={name} title={name} aria-current={page === name ? 'page' : undefined} className={'nav-item ' + (page === name ? 'active' : '')} onClick={() => navigate(name)}><Icon name={icon}/><span>{name}</span>{page === name && <i/>}</button>)}
      </nav>
      <div className="side-bottom">
        <div className="side-divider"/>
        <button className="workspace-button" aria-label="Workspace preferences" title="Workspace preferences" onClick={() => setModal({ type: 'settings' })}>
          <span className="workspace-avatar"><Icon name="wallet" size={20}/></span>
          <span className="workspace-text"><strong>Personal workspace</strong><small>Preferences</small></span>
          <Icon name="settings" size={17}/>
        </button>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{page}</strong></div>
        <div className="top-date"><Icon name="calendar" size={16}/>{dateLabel(today())}</div>
      </header>
      <div className="content">
        <div className="page-heading">
          <div><div className="eyebrow"><span/> PERSONAL FINANCE</div>
            <h1>{page === 'Overview' ? 'Financial overview' : page === 'Transactions' ? 'Transactions' : 'Budget planner'}</h1>
            <p>{page === 'Overview' ? 'A clear view of your spending and budgets.' : page === 'Transactions' ? 'Review and manage your recorded expenses.' : 'Set monthly limits and track your category spending.'}</p>
          </div>
          <div className="heading-actions">
            <button className="primary" onClick={page === 'Budgets' ? () => setModal({ type: 'category' }) : newExpense}><Icon name="plus" size={19}/>{page === 'Budgets' ? 'Add category' : 'Add expense'}</button>
          </div>
        </div>
        <PeriodSelector period={period} onApply={applyPeriod} onBack={previousPeriod ? restorePeriod : null}/>

        {error && <div className="error-banner" role="alert">{error}<button onClick={() => setRevision(r => r + 1)}>Retry</button></div>}
        {loading ? <div className="loading">Loading your workspace…</div> : !error && <>
          {page === 'Overview' && <>
            <div className="metrics">
              <Metric label="Total spent" value={money(data.summary?.total_spent)} icon="receipt" tone="mint" caption={data.summary?.expense_count + ' expenses in this period'}/>
              <Metric label="Period budget" value={money(data.summary?.total_budget)} icon="wallet" tone="lavender" caption="Based on monthly limits"/>
              <Metric label="Budget remaining" value={money(data.summary?.remaining)} icon="target" tone="peach" caption={data.summary?.remaining < 0 ? 'Over your period budget' : 'Available to spend'}/>
            </div>
            {period.start.slice(0, 7) !== period.end.slice(0, 7) &&
              <MonthlyBreakdown months={data.summary?.months || []} money={money} onOpen={openMonth}/>}
            <div className="insights">
              <SpendingChart expenses={data.expenses} period={period} money={money}/>
              <BudgetPanel summary={data.summary} money={money} onManage={() => navigate('Budgets')} onAdd={() => setModal({ type: 'category' })}/>
            </div>
            <SavingsInsights insights={data.summary?.insights || []} money={money}/>
            <TransactionsTable expenses={data.expenses.slice(0, 6)} categories={categoryMap} money={money}
              onEdit={e => setModal({ type: 'expense', item: e })} onDelete={e => setModal({ type: 'deleteExpense', item: e })}
              onAdd={newExpense} onView={() => navigate('Transactions')}/>
          </>}
          {page === 'Transactions' && <>
            <div className="filters">
              <label className="search-field"><Icon name="search" size={18}/><input placeholder="Search transactions" value={search} onChange={e => setSearch(e.target.value)}/></label>
              <select aria-label="Filter by category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
                <option value="">All categories</option>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <TransactionsTable expenses={filtered} categories={categoryMap} money={money} onAdd={newExpense}
              onEdit={e => setModal({ type: 'expense', item: e })} onDelete={e => setModal({ type: 'deleteExpense', item: e })}/>
          </>}
          {page === 'Budgets' && <section className="panel budget-list">
            <div className="panel-heading"><div><h2>Category budgets</h2><p>Monthly limits and spending for the selected period</p></div></div>
            {data.summary?.categories.length ? data.summary.categories.map(c => <div className="budget-row" key={c.category_id}>
              <span className={'category-icon ' + colorFor(c.category_id)}><Icon name={categoryIcon(c.category_name)}/></span>
              <div className="budget-row-body"><strong>{c.category_name}</strong><Progress value={c.total_spent} max={c.period_budget}/><small>{money(c.total_spent)} of {money(c.period_budget)} in this period · {money(c.monthly_budget)} monthly limit</small></div>
              <div className="row-actions"><IconButton icon="edit" label={'Edit ' + c.category_name} onClick={() => setModal({ type: 'category', item: categoryMap[c.category_id] })}/>
                <IconButton icon="trash" label={'Delete ' + c.category_name} onClick={() => setModal({ type: 'deleteCategory', item: categoryMap[c.category_id] })}/></div>
            </div>) : <Empty icon="target" title="No categories yet" text="Create a category to set your first monthly budget." action="Add category" onAction={() => setModal({ type: 'category' })}/>}
          </section>}
        </>}
        <footer>Ledger <span>·</span> Personal finance workspace</footer>
      </div>
    </main>

    {modal && <Modal title={modal.type === 'settings' ? 'Workspace preferences' : modal.type === 'firstCategory' ? 'Create a category first' :
      modal.type === 'expense' ? (modal.item ? 'Edit expense' : 'Add expense') :
      modal.type === 'category' ? (modal.item ? 'Edit category' : 'Add category') : 'Confirm deletion'} onClose={() => setModal(null)}>
      {modal.type === 'firstCategory' && <><p className="modal-copy">Every expense belongs to a category. Create one to start tracking your spending.</p><button className="primary full" onClick={() => setModal({ type: 'category', next: 'expense' })}>Create category</button></>}
      {modal.type === 'expense' && <ExpenseForm item={modal.item} categories={data.categories} period={period} onSaved={onSaved} onCancel={() => setModal(null)}/>}
      {modal.type === 'category' && <CategoryForm item={modal.item} onCancel={() => setModal(null)} onSaved={async message => {
        if (modal.next === 'expense') {
          setRevision(r => r + 1);
          const cats = await request('/categories');
          setData(d => ({ ...d, categories: cats }));
          setToast(message);
          setModal({ type: 'expense' });
        } else refresh(message);
      }}/>}
      {(modal.type === 'deleteExpense' || modal.type === 'deleteCategory') && <DeleteForm modal={modal} onCancel={() => setModal(null)} onSaved={refresh}/>}
      {modal.type === 'settings' && <SettingsForm currency={currency} onCancel={() => setModal(null)} onSaved={c => {
        localStorage.setItem('ledger-currency', c); setCurrency(c); setModal(null); setToast('Preferences saved');
      }}/>}
    </Modal>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>;
}

function presetFor(period) {
  return ['current', 'last', 'year'].find(key => samePeriod(period, presetPeriod(key))) || 'custom';
}

function PeriodSelector({ period, onApply, onBack }) {
  const [draft, setDraft] = useState(period);
  const [mode, setMode] = useState(() => presetFor(period));
  const [error, setError] = useState('');
  useEffect(() => {
    setDraft(period);
    setMode(presetFor(period));
    setError('');
  }, [period]);

  function choose(key) {
    setMode(key);
    setError('');
    if (key !== 'custom') {
      const next = presetPeriod(key);
      setDraft(next);
      onApply(next);
    }
  }
  function edit(field, value) {
    setMode('custom');
    setDraft(current => ({ ...current, [field]: value }));
    setError('');
  }
  function apply(event) {
    event.preventDefault();
    if (!draft.start || !draft.end || draft.end < draft.start) {
      setError('Choose a start date and an end date on or after it.');
      return;
    }
    onApply({ ...draft });
  }
  return <section className="panel period-panel" aria-labelledby="period-title">
    <div className="period-heading">
      <div><h2 id="period-title">Time period</h2><p>Showing {periodLabel(period)} · dates included</p>
        {onBack && <button className="text-button" onClick={onBack}>Back to full range</button>}</div>
      <div className="period-presets" aria-label="Time period presets">
        {[['current', 'This month'], ['last', 'Last month'], ['year', 'This year'], ['custom', 'Custom']].map(([key, label]) =>
          <button type="button" key={key} aria-pressed={mode === key} className={mode === key ? 'selected' : ''} onClick={() => choose(key)}>{label}</button>)}
      </div>
    </div>
    <form className="period-form" onSubmit={apply}>
      <label>Start date<input type="date" required value={draft.start} onChange={e => edit('start', e.target.value)}/></label>
      <span className="period-to">to</span>
      <label>End date<input type="date" required min={draft.start || undefined} value={draft.end} onChange={e => edit('end', e.target.value)}/></label>
      <button className="secondary" type="submit" disabled={samePeriod(draft, period)}>Apply dates</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="period-help">Budgets are calculated from monthly limits for the selected dates.</p>
  </section>;
}

function MonthlyBreakdown({ months, money, onOpen }) {
  return <section className="panel monthly-panel">
    <div className="panel-heading"><div><h2>Monthly breakdown</h2><p>Spending by month within your selected dates</p></div></div>
    {months.length ? <div className="monthly-list">{months.map(row => <div className="monthly-row" key={row.month}>
      <div><strong>{dateLabel(row.month + '-01', { month: 'long', year: 'numeric' })}</strong>
        <small>{row.expense_count} {row.expense_count === 1 ? 'expense' : 'expenses'}</small></div>
      <strong>{money(row.total_spent)}</strong>
      <button className="text-button" onClick={() => onOpen(row.month)}>View month <Icon name="arrow" size={16}/></button>
    </div>)}</div> : <p className="insight-empty">No expenses recorded in this range.</p>}
  </section>;
}

function SavingsInsights({ insights, money }) {
  return <section className="panel savings-panel">
    <div className="panel-heading"><div><h2>Savings insights</h2><p>Suggestions based on your spending in this period</p></div>
      <span className="chart-key"><i/> On device</span></div>
    {insights.length ? <div className="savings-grid">{insights.map((insight, index) => <article className="savings-card" key={index}>
      <span className="insight-icon"><Icon name="spark" size={18}/></span>
      <div><h3>{insight.title}</h3><p>{insight.detail}</p>
        {insight.potential_savings != null && <small>10% spending reduction scenario · {money(insight.potential_savings)}</small>}
      </div>
    </article>)}</div> : <p className="insight-empty">Add expenses in this period to see suggestions based on your activity.</p>}
    <p className="period-help">Suggestions use spending patterns and budget limits. Estimates are examples, and actual savings depend on your choices.</p>
  </section>;
}

function Metric({ label, value, icon, tone, caption }) {
  return <article className="metric"><div className="metric-top"><span>{label}</span><span className={'metric-icon ' + tone}><Icon name={icon} size={21}/></span></div>
    <strong>{value}</strong><small>{caption}</small></article>;
}

function SpendingChart({ expenses, period, money }) {
  const first = dayNumber(period.start);
  const last = dayNumber(period.end);
  const span = Math.max(1, last - first);
  const daily = new Map();
  expenses.forEach(e => daily.set(e.expense_date, (daily.get(e.expense_date) || 0) + e.amount));
  const entries = [...daily.entries()].sort(([a], [b]) => a.localeCompare(b));
  const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
  const max = Math.max(1, total);
  let running = 0;
  const points = [[48, 180], ...entries.map(([day, amount]) => {
    running += amount;
    return [48 + (dayNumber(day) - first) * 532 / span, 180 - running / max * 146];
  }), [580, 180 - total / max * 146]];
  const line = points.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ');
  const area = line + ' L580 180 L48 180 Z';
  const ticks = [...new Set(Array.from({ length: 5 }, (_, i) => first + Math.round((last - first) * i / 4)))];
  return <section className="panel chart-panel">
    <div className="panel-heading"><div><h2>Spending trend</h2><p>Cumulative spending by day</p></div><span className="chart-key"><i/> Spending</span></div>
    <div className="chart-wrap">
      <svg viewBox="0 0 600 218" role="img" aria-label={'Cumulative spending for ' + periodLabel(period) + ', ' + money(total)}>
        <defs><linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#4caa96" stopOpacity=".32"/><stop offset="100%" stopColor="#4caa96" stopOpacity=".015"/></linearGradient></defs>
        {[34, 82.7, 131.3, 180].map((y, i) => <g key={y}><line x1="48" x2="580" y1={y} y2={y} stroke="#e6eeeb" strokeDasharray="4 5"/>
          <text x="40" y={y + 4} textAnchor="end" className="axis-text">{expenses.length ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(max * (3 - i) / 3) : (i === 3 ? '0' : '—')}</text></g>)}
        {expenses.length > 0 && <><path d={area} fill="url(#area-fill)"/><path d={line} fill="none" stroke="#298b78" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/></>}
        {ticks.map((day, i) => <text key={day} x={48 + (day - first) * 532 / span} y="207" textAnchor={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'} className="axis-text">{dateLabel(dayString(day), { month: 'short', day: 'numeric' })}</text>)}
      </svg>
      {!expenses.length && <div className="chart-empty">Your spending trend will appear here</div>}
    </div>
  </section>;
}

function Progress({ value, max }) {
  const percent = max > 0 ? Math.min(100, Math.max(0, value / max * 100)) : value > 0 ? 100 : 0;
  return <div className="progress-track"><span className={value > max ? 'over' : ''} style={{ width: percent + '%' }}/></div>;
}

function BudgetPanel({ summary, money, onManage, onAdd }) {
  return <section className="panel budget-panel"><div className="panel-heading"><div><h2>Budget breakdown</h2><p>By category in this period</p></div></div>
    {summary?.categories.length ? <div className="budget-items">{summary.categories.slice(0, 4).map(c => <div className="budget-item" key={c.category_id}>
      <div className="budget-label"><span>{c.category_name}</span><small>{money(c.total_spent)} / {money(c.period_budget)}</small></div>
      <Progress value={c.total_spent} max={c.period_budget}/>
    </div>)}</div> : <div className="budget-empty"><span className="metric-icon mint"><Icon name="target"/></span><strong>No budgets yet</strong><p>Set category limits to see your progress here.</p><button className="text-button" onClick={onAdd}>Create a category <Icon name="arrow" size={16}/></button></div>}
    {!!summary?.categories.length && <button className="text-button manage" onClick={onManage}>Manage budgets <Icon name="arrow" size={16}/></button>}
  </section>;
}

function IconButton({ icon, label, onClick }) {
  return <button className="icon-button" aria-label={label} title={label} onClick={onClick}><Icon name={icon} size={17}/></button>;
}

function Empty({ icon, title, text, action, onAction }) {
  return <div className="empty"><span className="metric-icon mint"><Icon name={icon}/></span><strong>{title}</strong><p>{text}</p>
    {action && <button className="text-button" onClick={onAction}>{action} <Icon name="arrow" size={16}/></button>}</div>;
}

function TransactionsTable({ expenses, categories, money, onEdit, onDelete, onAdd, onView }) {
  return <section className="panel transactions"><div className="panel-heading"><div><h2>{onView ? 'Recent transactions' : 'Transaction history'}</h2><p>{onView ? 'Your latest expenses in this period' : expenses.length + ' matching expenses'}</p></div>
    {onView && <button className="text-button" onClick={onView}>View all <Icon name="arrow" size={16}/></button>}</div>
    {expenses.length ? <div className="table-scroll"><table><thead><tr><th>Transaction</th><th>Category</th><th>Date</th><th className="amount-cell">Amount</th><th><span className="sr-only">Actions</span></th></tr></thead>
      <tbody>{expenses.map(e => { const c = categories[e.category_id]; return <tr key={e.id}>
        <td><div className="transaction-name"><span className={'category-icon ' + colorFor(e.category_id)}><Icon name={categoryIcon(c?.name)}/></span><strong>{e.description}</strong></div></td>
        <td><span className="category-tag">{c?.name || 'Unknown'}</span></td><td className="muted">{dateLabel(e.expense_date)}</td><td className="amount-cell"><strong>{money(e.amount)}</strong></td>
        <td><div className="row-actions"><IconButton icon="edit" label={'Edit ' + e.description} onClick={() => onEdit(e)}/><IconButton icon="trash" label={'Delete ' + e.description} onClick={() => onDelete(e)}/></div></td>
      </tr>; })}</tbody></table></div> :
      <Empty icon="receipt" title="No transactions to show" text="Add an expense or change your filters to see activity here." action="Add expense" onAction={onAdd}/>}
  </section>;
}

function Modal({ title, children, onClose }) {
  const ref = React.useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className="dialog" onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="dialog-inner"><div className="dialog-heading"><h2>{title}</h2><IconButton icon="close" label="Close dialog" onClick={onClose}/></div>{children}</div>
  </dialog>;
}

function FormActions({ onCancel, busy, label }) {
  return <div className="form-actions"><button type="button" className="secondary" onClick={onCancel}>Cancel</button>
    <button className="primary" disabled={busy}>{busy ? 'Saving…' : label}</button></div>;
}

function ExpenseForm({ item, categories, period, onSaved, onCancel }) {
  const [description, setDescription] = useState(item?.description || '');
  const [amount, setAmount] = useState(item?.amount ?? '');
  const [category, setCategory] = useState(String(item?.category_id || categories[0]?.id || ''));
  const [date, setDate] = useState(item?.expense_date || (today() >= period.start && today() <= period.end ? today() : period.start));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await save('/expenses' + (item ? '/' + item.id : ''), {
        description, amount: Number(amount), category_id: Number(category), expense_date: date,
      }, item ? 'PUT' : 'POST');
      onSaved(item ? 'Expense updated' : 'Expense added', date);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <form onSubmit={submit}>
    <label className="field">Description<input autoFocus required maxLength="160" value={description} placeholder="e.g. Weekly groceries" onChange={e => setDescription(e.target.value)}/></label>
    <div className="field-grid"><label className="field">Amount<input required type="number" min="0.01" step="0.01" value={amount} placeholder="0.00" onChange={e => setAmount(e.target.value)}/></label>
      <label className="field">Date<input required type="date" value={date} onChange={e => setDate(e.target.value)}/></label></div>
    <label className="field">Category<select required value={category} onChange={e => setCategory(e.target.value)}>
      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <FormActions onCancel={onCancel} busy={busy} label={item ? 'Save changes' : 'Add expense'}/>
  </form>;
}

function CategoryForm({ item, onSaved, onCancel }) {
  const [name, setName] = useState(item?.name || '');
  const [budget, setBudget] = useState(item?.monthly_budget ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await save('/categories' + (item ? '/' + item.id : ''), { name, monthly_budget: Number(budget) }, item ? 'PUT' : 'POST');
      await onSaved(item ? 'Category updated' : 'Category created');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <form onSubmit={submit}>
    <label className="field">Category name<input autoFocus required maxLength="60" placeholder="e.g. Groceries" value={name} onChange={e => setName(e.target.value)}/></label>
    <label className="field">Monthly budget<input required type="number" min="0" step="0.01" placeholder="0.00" value={budget} onChange={e => setBudget(e.target.value)}/></label>
    <p className="field-help">This limit applies to every month.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <FormActions onCancel={onCancel} busy={busy} label={item ? 'Save changes' : 'Create category'}/>
  </form>;
}

function DeleteForm({ modal, onCancel, onSaved }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true); setError('');
    try {
      const kind = modal.type === 'deleteExpense' ? 'expenses' : 'categories';
      await remove('/' + kind + '/' + modal.item.id);
      onSaved(kind === 'expenses' ? 'Expense deleted' : 'Category deleted');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <><p className="modal-copy">Delete <strong>{modal.item.description || modal.item.name}</strong>? This cannot be undone.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions"><button className="secondary" onClick={onCancel}>Cancel</button>
      <button className="danger" disabled={busy} onClick={confirm}>{busy ? 'Deleting…' : 'Delete'}</button></div></>;
}

function SettingsForm({ currency, onCancel, onSaved }) {
  const [value, setValue] = useState(currency);
  return <form onSubmit={e => { e.preventDefault(); onSaved(value); }}>
    <label className="field">Display currency<select value={value} onChange={e => setValue(e.target.value)}>
      {['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'].map(c => <option key={c}>{c}</option>)}
    </select></label>
    <p className="field-help">Changes the display symbol only. Existing amounts are not converted.</p>
    <FormActions onCancel={onCancel} label="Save preferences"/>
  </form>;
}

createRoot(document.getElementById('root')).render(<App/>);
