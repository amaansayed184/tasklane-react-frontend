import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Folder,
  Folders,
  Globe2,
  Layers,
  LayoutGrid,
  ListChecks,
  LogOut,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  api,
  ApiError,
  editable,
  errorText,
  formatDate,
  initials,
  isActive,
  statusText,
  today,
} from './api';
import type { Login, Person, Project, Status, Task, User } from './api';
import { Auth, Brand, Editor } from './forms';
import type { Modal } from './forms';
import './styles.css';

type Snapshot = { user: User; projects: Project[]; tasks: Task[]; people: Person[] };
const route = () => location.hash.slice(1) || '/projects';
const sessionKey = 'tasklane.token';

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(sessionKey) || '');
  const [notice, setNotice] = useState('');
  const end = useCallback((message = '') => {
    sessionStorage.removeItem(sessionKey);
    setToken('');
    setNotice(message);
    location.hash = '/projects';
  }, []);
  function start(login: Login) {
    sessionStorage.setItem(sessionKey, login.token);
    setToken(login.token);
    setNotice('');
  }
  return token ? <Workspace token={token} end={end} /> : <Auth start={start} notice={notice} />;
}

function Workspace({ token, end }: { token: string; end: (message?: string) => void }) {
  const [path, navigate] = useState(route);
  const [snapshot, set] = useState<Snapshot>();
  const [error, fail] = useState(''),
    [loading, spin] = useState(false),
    [drawer, show] = useState(false);
  const [modal, open] = useState<Modal | null>(null);
  const [saving, saveId] = useState<number | null>(null);
  const [query, search] = useState(''),
    [filter, select] = useState('');
  const sequence = useRef(0);
  const expired = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.code === 401) {
        end('Your session ended. Please sign in again.');
        return true;
      }
      return false;
    },
    [end],
  );
  const refresh = useCallback(async () => {
    const n = ++sequence.current;
    spin(true);
    try {
      const user = await api<User>('/me', token);
      const [projects, tasks, people] = await Promise.all([
        api<Project[]>('/projects', token),
        api<Task[]>('/tasks', token),
        user.role === 'ADMIN' ? api<Person[]>('/users', token) : Promise.resolve([]),
      ]);
      if (sequence.current === n) {
        set({ user, projects, tasks, people });
        fail('');
      }
    } catch (e) {
      if (n === sequence.current && !expired(e)) fail(errorText(e));
    } finally {
      if (n === sequence.current) spin(false);
    }
  }, [token, expired]);
  useEffect(() => {
    void refresh();
    const check = () => {
      if (!document.hidden) void refresh();
    };
    const interval = setInterval(check, 60000);
    window.addEventListener('focus', check);
    return () => {
      sequence.current++;
      clearInterval(interval);
      window.removeEventListener('focus', check);
    };
  }, [refresh]);
  useEffect(() => {
    const change = () => {
      navigate(route());
      show(false);
      search('');
      select('');
      open(null);
      window.scrollTo(0, 0);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show(false);
    };
    window.addEventListener('hashchange', change);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('hashchange', change);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  async function logout() {
    sequence.current++;
    try {
      await api('/logout', token, 'POST');
      end();
    } catch (e) {
      if (!expired(e))
        end('Signed out here. The API could not confirm that your token was revoked.');
    }
  }
  async function save(path: string, method: string, body?: unknown) {
    try {
      await api(path, token, method, body);
      open(null);
      if (method === 'DELETE') location.hash = '/projects';
      if (method === 'POST') {
        search('');
        select('');
      }
      await refresh();
    } catch (e) {
      if (!expired(e)) throw e;
    }
  }
  async function update(t: Task, status: string) {
    saveId(t.id);
    try {
      await save('/tasks/' + t.id + '/status', 'PATCH', { status, expected_status: t.status });
    } catch (e) {
      await refresh();
      fail(errorText(e));
    } finally {
      saveId(null);
    }
  }
  if (!snapshot)
    return (
      <main className="loading">
        <Brand />
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="primary" onClick={refresh}>
              Try again
            </button>
            <button className="link" onClick={logout}>
              Sign out
            </button>
          </>
        ) : (
          <p role="status">Loading workspace…</p>
        )}
      </main>
    );
  const { projects, user, tasks, people } = snapshot;
  const admin = user.role === 'ADMIN',
    home = path === '/projects',
    all = path === '/tasks';
  const project = projects.find((p) => path === '/projects/' + p.id);
  const taskLabel = admin ? 'All tasks' : 'My tasks';
  const heading = home ? 'Projects' : all ? taskLabel : project?.name || 'Project unavailable';
  const scope = project ? tasks.filter((t) => t.project_id === project.id) : tasks;
  const rows = scope.filter(
    (t) =>
      (!filter || t.status === filter) &&
      [t.title, t.description, t.project.name, t.assignee.name]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const nav = (url: string) => ({
    href: '#' + url,
    'aria-current': path === url ? ('page' as const) : undefined,
    onClick: () => show(false),
  });
  const newTask = (
    <button
      className={home ? 'secondary' : 'primary'}
      disabled={!projects.length}
      onClick={() => open({ kind: 'task' })}
    >
      <Plus size={17} />
      New task
    </button>
  );
  return (
    <div className="shell">
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('content')?.focus();
        }}
      >
        Skip to content
      </a>
      {drawer && (
        <button aria-label="Close navigation" className="shade" onClick={() => show(false)} />
      )}
      <aside id="nav" className={drawer ? 'shown' : ''}>
        <div className="sidehead">
          <Brand />
          <button className="icon mobile" aria-label="Hide menu" onClick={() => show(false)}>
            <X />
          </button>
        </div>
        <nav aria-label="Workspace">
          <a {...nav('/projects')}>
            <LayoutGrid />
            Projects
          </a>
          <a {...nav('/tasks')}>
            <ListChecks />
            {taskLabel}
            <small>{tasks.length}</small>
          </a>
          <h2>Projects</h2>
          {projects.map((p) => (
            <a key={p.id} {...nav('/projects/' + p.id)}>
              <i className={'dot tint' + (p.id % 4)} />
              <span>{p.name}</span>
            </a>
          ))}
        </nav>
        <div className="person">
          <span className="avatar">{initials(user.name)}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{admin ? 'Administrator' : 'Member'}</small>
          </div>
          <button className="icon" title="Sign out" aria-label="Sign out" onClick={logout}>
            <LogOut />
          </button>
        </div>
      </aside>
      <div className="body">
        <header>
          <button
            className="icon mobile"
            aria-label="Open menu"
            aria-expanded={drawer}
            aria-controls="nav"
            onClick={() => show(true)}
          >
            <Menu />
          </button>
          <span className="crumb">{project ? <a href="#/projects">Projects</a> : 'Workspace'}</span>
          <ChevronRight className="crumb" size={14} />
          <strong>{heading}</strong>
          <time dateTime={today()}>
            <CalendarDays size={16} />
            {formatDate(today())} UTC
          </time>
          <button
            className="icon"
            aria-label="Refresh workspace"
            title="Refresh workspace"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw className={loading ? 'spin' : ''} />
          </button>
        </header>
        <main id="content" tabIndex={-1}>
          {error && (
            <div className="alert" role="alert">
              {error}{' '}
              <button className="link" onClick={refresh}>
                Retry
              </button>
            </div>
          )}
          <section className="heading">
            <div>
              <h1>{heading}</h1>
              <p>
                {home
                  ? admin
                    ? 'Track progress and manage work across your team.'
                    : 'Track the work assigned to you across projects.'
                  : all
                    ? admin
                      ? 'Monitor assignments and close overdue work.'
                      : 'Select a status to update your work. Done is final.'
                    : project?.description || 'You may no longer have access to this project.'}
              </p>
            </div>
            {admin && (
              <div className="tools">
                {project && (
                  <>
                    <button
                      className="icon"
                      title="Edit project"
                      aria-label="Edit project"
                      onClick={() => open({ kind: 'project', item: project })}
                    >
                      <Pencil />
                    </button>
                    {!project.tasks_count && (
                      <button
                        className="icon"
                        title="Delete project"
                        aria-label="Delete project"
                        onClick={() => open({ kind: 'delete', item: project })}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </>
                )}
                {home ? (
                  <button className="primary" onClick={() => open({ kind: 'project' })}>
                    <Plus size={18} />
                    New project
                  </button>
                ) : (
                  (all || project) && newTask
                )}
              </div>
            )}
          </section>
          {!project && !home && !all ? (
            <a className="link" href="#/projects">
              Return to projects
            </a>
          ) : (
            <>
              {home && (
                <div className="cards">
                  {projects.map((p) => {
                    const percent = p.tasks_count
                      ? Math.round((p.done_count * 100) / p.tasks_count)
                      : 0;
                    const Glyph = [Folder, Globe2, Users, Layers][p.id % 4];
                    return (
                      <a
                        key={p.id}
                        href={'#/projects/' + p.id}
                        className={'card tint' + (p.id % 4)}
                      >
                        <div className="card-top">
                          <span>
                            <Glyph size={21} />
                          </span>
                          {p.overdue_count > 0 && (
                            <small className="pill OVERDUE">{p.overdue_count} overdue</small>
                          )}
                          <ArrowUpRight size={19} />
                        </div>
                        <h2>{p.name}</h2>
                        <p>{p.description}</p>
                        <div className="completion">
                          <span>
                            {p.done_count} of {p.tasks_count} finished
                          </span>
                          <strong>{percent}%</strong>
                        </div>
                        <div className="track">
                          <i style={{ width: percent + '%' }} />
                        </div>
                      </a>
                    );
                  })}
                </div>
              )}
              <div className="list-head">
                <h2>
                  {home ? taskLabel : 'Tasks'} <small>{rows.length}</small>
                </h2>
                <div className="filters">
                  <label className="search">
                    <Search size={16} />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                      aria-label="Search tasks"
                      placeholder="Search tasks"
                    />
                  </label>
                  <select
                    aria-label="Filter status"
                    value={filter}
                    onChange={(e) => select(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {Object.entries(statusText).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  {home && admin && newTask}
                </div>
              </div>
              <section aria-label="Tasks" className={'list ' + (admin ? 'admin' : 'member')}>
                {!rows.length ? (
                  <div className="empty">
                    <Folders />
                    <h3>{query || filter ? 'No matching tasks' : 'No tasks yet'}</h3>
                    <p>
                      {query || filter
                        ? 'Try a different search or status.'
                        : !admin
                          ? 'Your assignments will appear here.'
                          : !projects.length
                            ? 'Create your first project to get started.'
                            : 'Create a task and assign it to a team member.'}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="row labels" aria-hidden="true">
                      <span>Task</span>
                      {admin && <span>Assignee</span>}
                      <span>Priority</span>
                      <span>Due date · UTC</span>
                      <span>Status</span>
                      {admin && <span />}
                    </div>
                    {rows.map((t) => {
                      const canEdit = editable(t),
                        pending = isActive(t) && !canEdit;
                      return (
                        <article className="row" key={t.id} aria-label={t.title}>
                          <details>
                            <summary>
                              <ChevronRight size={15} />
                              <span>
                                {t.title}
                                {!project && <small>{t.project.name}</small>}
                              </span>
                            </summary>
                            <p>{t.description}</p>
                          </details>
                          {admin && (
                            <span className="assignee">
                              <span className="avatar">{initials(t.assignee.name)}</span>
                              {t.assignee.name}
                            </span>
                          )}
                          <span className={'priority ' + t.priority}>
                            <i />
                            <i />
                            <i />
                            {t.priority[0] + t.priority.slice(1).toLowerCase()}
                          </span>
                          <time
                            dateTime={t.due_date}
                            title={t.due_date + ' UTC'}
                            className={t.status === 'OVERDUE' || pending ? 'late' : ''}
                          >
                            <CalendarDays size={14} />
                            {t.due_date === today() ? 'Today' : formatDate(t.due_date)}
                          </time>
                          <div className="state">
                            {!admin && canEdit ? (
                              <label className={'pill ' + t.status}>
                                <select
                                  aria-label={'Status for ' + t.title}
                                  value={t.status}
                                  disabled={saving !== null}
                                  onChange={(e) => update(t, e.target.value)}
                                >
                                  <option value="TODO">To do</option>
                                  <option value="IN_PROGRESS">In progress</option>
                                  <option value="DONE">Done (final)</option>
                                </select>
                                <ChevronDown size={13} />
                              </label>
                            ) : (
                              <span
                                className={'pill ' + (pending ? 'OVERDUE' : t.status)}
                                title={pending ? 'Locked until the next overdue check' : undefined}
                              >
                                {t.status === 'DONE' ? (
                                  <CircleCheck size={13} />
                                ) : t.status === 'CLOSED' ? (
                                  <CheckCheck size={13} />
                                ) : (
                                  <i />
                                )}
                                {pending ? 'Past due' : statusText[t.status]}
                              </span>
                            )}
                          </div>
                          {admin && (
                            <div className="row-tools">
                              {canEdit ? (
                                <button
                                  className="icon"
                                  aria-label={'Edit ' + t.title}
                                  onClick={() => open({ kind: 'task', item: t })}
                                >
                                  <Pencil size={15} />
                                </button>
                              ) : (
                                t.status === 'OVERDUE' && (
                                  <button
                                    className="link"
                                    aria-label={'Close ' + t.title}
                                    onClick={() => open({ kind: 'close', item: t })}
                                  >
                                    Close
                                  </button>
                                )
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </>
                )}
              </section>
              <p className="legend">
                <ClipboardList size={15} />
                Dates use UTC. Past-due work locks at midnight and is marked overdue on the next
                scheduled check.
              </p>
            </>
          )}
        </main>
      </div>
      {modal && (
        <Editor
          modal={modal}
          projects={projects}
          current={project?.id || null}
          people={people}
          dismiss={() => open(null)}
          save={save}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
