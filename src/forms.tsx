import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { api, errorText, today } from './api';
import type { Login, Task, Person, Project } from './api';

export function Brand() {
  return (
    <div className="brand">
      <img width="34" height="34" src="/mark.svg" alt="" />
      Tasklane
    </div>
  );
}

export function Auth({ start, notice }: { start: (s: Login) => void; notice: string }) {
  const [signUp, set] = useState(false),
    [error, setError] = useState(''),
    [busy, wait] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    setError('');
    try {
      start(
        await api<Login>(
          signUp ? '/register' : '/login',
          '',
          'POST',
          Object.fromEntries(new FormData(e.currentTarget)),
        ),
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="auth">
      <div className="access">
        <Brand />
        <form onSubmit={submit} key={String(signUp)}>
          <h1>{signUp ? 'Create your account' : 'Welcome back'}</h1>
          <p>
            {signUp
              ? 'Your admin can assign tasks once you join.'
              : 'Sign in to your project workspace.'}
          </p>
          {signUp && (
            <label>
              Full name
              <input required name="name" maxLength={100} autoComplete="name" />
            </label>
          )}
          <label>
            Email address
            <input
              required
              name="email"
              type="email"
              maxLength={255}
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              required
              minLength={signUp ? 10 : 1}
              maxLength={72}
              type="password"
              autoComplete={signUp ? 'new-password' : 'current-password'}
              placeholder={signUp ? 'At least 10 characters' : 'Enter your password'}
            />
          </label>
          {(error || notice) && (
            <p className="danger" role="alert">
              {error || notice}
            </p>
          )}
          <button className="primary wide" disabled={busy}>
            {busy ? 'Please wait…' : signUp ? 'Create account' : 'Sign in'}
            <ArrowRight size={17} />
          </button>
          <p className="prompt">
            {signUp ? 'Already registered?' : 'New to Tasklane?'}{' '}
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => {
                set(!signUp);
                setError('');
              }}
            >
              {signUp ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>
        <small>Tasklane &nbsp; / &nbsp; Project workspace</small>
      </div>
      <div className="art" aria-hidden="true">
        <div className="orbit">
          <div className="sheet back" />
          <div className="sheet mid" />
          <div className="sheet front">
            {[0, 1, 2].map((n) => (
              <div key={n}>
                <span>{n !== 2 && <Check size={20} />}</span>
                <i />
                <b />
              </div>
            ))}
          </div>
          <div className="seal">
            <Check size={64} strokeWidth={3} />
          </div>
        </div>
      </div>
    </main>
  );
}

export type Modal =
  | { kind: 'project'; item?: Project }
  | { kind: 'task'; item?: Task }
  | { kind: 'delete'; item: Project }
  | { kind: 'close'; item: Task };
type Props = {
  modal: Modal;
  people: Person[];
  projects: Project[];
  current: number | null;
  dismiss: () => void;
  save: (path: string, method: string, body?: unknown) => Promise<void>;
};
export function Editor({ modal, people, projects, current, dismiss, save }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const task = modal.kind === 'task' ? modal.item : undefined;
  const project = modal.kind === 'project' ? modal.item : undefined;
  const confirm = modal.kind === 'close' || modal.kind === 'delete';
  const title =
    modal.kind === 'close'
      ? 'Close overdue task'
      : modal.kind === 'delete'
        ? 'Delete project'
        : modal.kind === 'project'
          ? project
            ? 'Edit project'
            : 'New project'
          : task
            ? 'Edit task'
            : 'New task';
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      switch (modal.kind) {
        case 'project':
          await save(
            project ? '/projects/' + project.id : '/projects',
            project ? 'PUT' : 'POST',
            data,
          );
          break;
        case 'task': {
          const { project_id, ...fields } = data;
          await save(
            task ? '/tasks/' + task.id : '/projects/' + project_id + '/tasks',
            task ? 'PUT' : 'POST',
            { ...fields, assigned_user_id: Number(fields.assigned_user_id) },
          );
          break;
        }
        case 'delete':
          await save('/projects/' + modal.item.id, 'DELETE');
          break;
        case 'close':
          await save('/tasks/' + modal.item.id + '/close', 'POST');
          break;
      }
    } catch (err) {
      setBusy(false);
      setError(errorText(err));
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss();
      }}
    >
      <form onSubmit={submit}>
        <div className="dialog-top">
          <h2 id="modal-title">{title}</h2>
          <button
            aria-label="Dismiss"
            className="icon"
            type="button"
            disabled={busy}
            onClick={dismiss}
          >
            <X />
          </button>
        </div>
        {modal.kind === 'task' && (
          <>
            {!task && (
              <label>
                Project
                <select name="project_id" defaultValue={current || ''} required>
                  <option value="">Select a project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Task title
              <input name="title" required defaultValue={task?.title} maxLength={160} />
            </label>
          </>
        )}
        {modal.kind === 'project' && (
          <label>
            Project name
            <input name="name" required defaultValue={project?.name} maxLength={120} />
          </label>
        )}
        {!confirm && (
          <label>
            Description
            <textarea
              name="description"
              rows={3}
              required
              defaultValue={modal.item?.description}
              maxLength={modal.kind === 'project' ? 3000 : 5000}
            />
          </label>
        )}
        {modal.kind === 'task' && (
          <>
            <label>
              Assign to
              <select name="assigned_user_id" required defaultValue={task?.assigned_user_id || ''}>
                <option value="">Select a team member</option>
                {people.map((u) => (
                  <option value={u.id} key={u.id}>
                    {u.name} · {u.email}
                  </option>
                ))}
              </select>
            </label>
            {!people.length && <p>Register a user before assigning tasks.</p>}
            <div className="pair">
              <label>
                Priority
                <select name="priority" defaultValue={task?.priority || 'MEDIUM'}>
                  {['Low', 'Medium', 'High'].map((p) => (
                    <option key={p} value={p.toUpperCase()}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Due date (UTC)
                <input
                  name="due_date"
                  required
                  type="date"
                  min={today()}
                  defaultValue={task?.due_date}
                />
              </label>
            </div>
          </>
        )}
        {modal.kind === 'close' && (
          <p>Close “{modal.item.title}”? A closed task cannot be reopened.</p>
        )}
        {modal.kind === 'delete' && (
          <p>Remove the empty project “{modal.item.name}”? This cannot be undone.</p>
        )}
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="secondary" disabled={busy} onClick={dismiss}>
            Cancel
          </button>
          <button
            className={'primary ' + (modal.kind === 'delete' ? 'destructive' : '')}
            disabled={busy || (modal.kind === 'task' && !people.length)}
          >
            {busy
              ? 'Saving…'
              : confirm
                ? modal.kind === 'close'
                  ? 'Close task'
                  : 'Delete project'
                : modal.item
                  ? 'Save changes'
                  : modal.kind === 'project'
                    ? 'Create project'
                    : 'Create task'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
