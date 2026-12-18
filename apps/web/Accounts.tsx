import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Building2,
  KeyRound,
  UserPlus,
  UsersRound,
  Search,
  RefreshCw,
  ShieldCheck,
  X,
  ChevronRight,
  Plus,
  Eye,
  EyeOff,
} from "lucide-react";
import { roles, type Identity, type Role } from "../../packages/core";
import type { Member, Directory } from "../../packages/accounts";
import { api, field, go, Problem, useLoad, useT } from "./client";
import "./accounts.css";

type Dept = Directory["departments"][number];
type Editor =
  | { kind: "account"; member?: Member }
  | { kind: "department"; dept?: Dept; count: number };
function useRoleNames() {
  const t = useT();
  return {
    admin: t("Super Admin", "سپر ایڈمن"),
    platform: t("Platform", "پلیٹ فارم"),
    student: t("Student", "طالب علم"),
    doctor: t("Doctor", "ڈاکٹر"),
    instructor: t("Instructor", "استاد"),
    reviewer: t("Reviewer", "جائزہ کار"),
    reception: t("Reception", "استقبالیہ"),
    nurse: t("Nurse", "نرس"),
    auditor: t("Auditor", "آڈیٹر"),
  };
}
function Save({
  children,
  label,
  save,
  conflict,
  disabled = false,
}: {
  children: ReactNode;
  label: string;
  save: (
    data: FormData,
    key: ReturnType<typeof crypto.randomUUID>,
  ) => Promise<void>;
  conflict?: string;
  disabled?: boolean;
}) {
  const t = useT(),
    [error, warn] = useState(""),
    [busy, working] = useState(false),
    key = useRef(crypto.randomUUID());
  return (
    <form
      onInput={() => {
        key.current = crypto.randomUUID();
        warn("");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (disabled || busy) return;
        const data = new FormData(e.currentTarget);
        if (data.has("password")) {
          const pass = String(data.get("password"));
          if (pass.trim().length < 12)
            return warn(
              t(
                "Use at least 12 characters excluding outer spaces.",
                "کم از کم ۱۲ حروف درج کریں۔",
              ),
            );
          if (pass !== data.get("repeat"))
            return warn(
              t("The passwords do not match.", "پاس ورڈ ایک جیسے نہیں ہیں۔"),
            );
          if (pass === data.get("current"))
            return warn(
              t("Choose a different password.", "مختلف پاس ورڈ منتخب کریں۔"),
            );
        }
        working(true);
        warn("");
        try {
          await save(data, key.current);
        } catch (err) {
          const status = err instanceof Problem ? err.status : 0;
          warn(
            status === 409
              ? conflict ||
                  t(
                    "This record changed. Close and refresh before trying again.",
                    "ریکارڈ بدل گیا ہے۔ فہرست تازہ کریں۔",
                  )
              : status === 403
                ? t(
                    "Check your current password or permissions.",
                    "موجودہ پاس ورڈ یا اجازت چیک کریں۔",
                  )
                : status === 400
                  ? t(
                      "Check the fields and choose a different password if resetting.",
                      "درج تفصیلات چیک کریں اور نیا پاس ورڈ منتخب کریں۔",
                    )
                  : status === 429
                    ? t(
                        "Too many attempts. Please wait a minute.",
                        "ایک منٹ بعد کوشش کریں۔",
                      )
                    : t(
                        "Save unconfirmed. Check the connection and try again.",
                        "رابطہ چیک کرکے دوبارہ کوشش کریں۔",
                      ),
          );
        } finally {
          working(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        {children}
        {error && <div role="alert">{error}</div>}
        <button className="primary" disabled={busy || disabled}>
          {busy ? t("Saving…", "محفوظ ہو رہا ہے") : label}
        </button>
      </fieldset>
    </form>
  );
}
function NewPassword({ temporary = false }: { temporary?: boolean }) {
  const t = useT(),
    [show, reveal] = useState(false);
  return (
    <div className="stack">
      <label>
        {temporary
          ? t("Temporary password", "عارضی پاس ورڈ")
          : t("New password", "نیا پاس ورڈ")}
        <input
          type={show ? "text" : "password"}
          dir="ltr"
          name="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
        />
      </label>
      <label>
        {t("Confirm password", "پاس ورڈ کی تصدیق")}
        <input
          type={show ? "text" : "password"}
          dir="ltr"
          name="repeat"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
        />
      </label>
      <div className="password-hint">
        <small>{t("12–128 characters", "۱۲ تا ۱۲۸ حروف")}</small>
        <button type="button" onClick={() => reveal(!show)}>
          {show ? <EyeOff /> : <Eye />}
          {show ? t("Hide", "چھپائیں") : t("Show", "دکھائیں")}
        </button>
      </div>
      {temporary && (
        <small>
          {t(
            "Share privately. The user must replace it at sign-in.",
            "محفوظ طریقے سے دیں۔ صارف کو پہلے لاگ ان پر پاس ورڈ بدلنا ہوگا۔",
          )}
        </small>
      )}
    </div>
  );
}
export function PasswordPage({
  user,
  done,
}: {
  user: Identity;
  done: () => void;
}) {
  const t = useT();
  return (
    <main className="password-page">
      <article>
        <KeyRound />
        <h2>
          {user.resetRequired
            ? t("Replace temporary password", "عارضی پاس ورڈ تبدیل کریں")
            : t("Change password", "پاس ورڈ تبدیل کریں")}
        </h2>
        <p>
          <bdi>{user.actor}</bdi> ·{" "}
          {t(
            "You’ll be signed out on every device.",
            "تمام آلات سے سائن آؤٹ ہو جائے گا۔",
          )}
        </p>
        <Save
          label={t("Change password", "پاس ورڈ تبدیل کریں")}
          save={async (f, key) => {
            await api(
              "account/password",
              { current: f.get("current"), password: f.get("password") },
              key,
            );
            done();
          }}
        >
          <label>
            {user.resetRequired
              ? t("Temporary password", "عارضی پاس ورڈ")
              : t("Current password", "موجودہ پاس ورڈ")}
            <input
              required
              name="current"
              dir="ltr"
              autoComplete="current-password"
              type="password"
              minLength={12}
              maxLength={128}
            />
          </label>
          <NewPassword />
        </Save>
        {!user.resetRequired && (
          <button onClick={() => go("/workspace")}>
            {t("Back to workspace", "مرکز پر واپس جائیں")}
          </button>
        )}
      </article>
    </main>
  );
}
function MemberEditor({
  member: m,
  departments,
  self,
  finish,
}: {
  member?: Member;
  departments: Dept[];
  self: boolean;
  finish: (message: string) => void;
}) {
  const t = useT(),
    names = useRoleNames();
  const [mode, select] = useState<"profile" | "reset" | "status" | "revoke">(
    "profile",
  );
  const [chosen, assign] = useState<Role[]>(m?.roles || []);
  const [sign, privilege] = useState<string[]>(m?.privileges || []);
  const username = m?.username;
  const target = { username, version: m?.version };
  const toggle = (r: Role) => {
    if (chosen.includes(r)) {
      assign(chosen.filter((x) => x !== r));
      privilege(sign.filter((x) => x !== r));
    } else assign([...chosen, r]);
  };
  const actions = {
    profile: t("Profile & roles", "پروفائل اور کردار"),
    reset: t("Reset password", "پاس ورڈ ری سیٹ"),
    status: m?.enabled ? t("Disable", "بند کریں") : t("Enable", "فعال کریں"),
    revoke: t("Sign out all", "تمام سیشن ختم کریں"),
  };
  return (
    <>
      <h2 id="edit-title">
        {m ? <bdi>{username}</bdi> : t("Create account", "اکاؤنٹ بنائیں")}
      </h2>
      {m && !self && (
        <div className="row manage-actions">
          {(["profile", "reset", "status", "revoke"] as const).map((k) => (
            <button key={k} aria-pressed={mode === k} onClick={() => select(k)}>
              {actions[k]}
            </button>
          ))}
        </div>
      )}
      {m && mode !== "profile" ? (
        <Save
          key={mode}
          label={
            mode === "reset"
              ? t("Set temporary password", "عارضی پاس ورڈ رکھیں")
              : mode === "status"
                ? m.enabled
                  ? t("Disable account", "اکاؤنٹ بند کریں")
                  : t("Enable account", "اکاؤنٹ فعال کریں")
                : t("End all sessions", "تمام سیشن ختم کریں")
          }
          save={async (f, key) => {
            const payload =
              mode === "status"
                ? { ...target, enabled: !m.enabled }
                : mode === "reset"
                  ? { ...target, password: f.get("password") }
                  : target;
            await api("admin/accounts/" + mode, payload, key);
            finish(
              username +
                " · " +
                (mode === "status"
                  ? m.enabled
                    ? t("Account disabled", "اکاؤنٹ بند ہوگیا")
                    : t("Account enabled", "اکاؤنٹ فعال ہوگیا")
                  : mode === "reset"
                    ? t("Temporary password set", "عارضی پاس ورڈ محفوظ ہوگیا")
                    : t("Sessions ended", "سیشن ختم ہوگئے")),
            );
          }}
        >
          <div className="danger">
            {mode === "status"
              ? m.enabled
                ? t(
                    "This user will be signed out and cannot sign in again until enabled. Records will be kept.",
                    "صارف کی رسائی بند ہوگی۔ ریکارڈ محفوظ رہیں گے۔",
                  )
                : t(
                    "Restore sign-in with the assigned roles.",
                    "موجودہ کرداروں کے ساتھ رسائی بحال کریں۔",
                  )
              : mode === "reset"
                ? t(
                    "The previous password will stop working and all sessions will end.",
                    "پرانا پاس ورڈ اور تمام سیشن ختم ہوجائیں گے۔",
                  )
                : t(
                    "End this user’s sessions on all devices. They can sign in again.",
                    "تمام سیشن ختم ہوں گے۔ صارف دوبارہ سائن ان کر سکتا ہے۔",
                  )}
          </div>
          {mode === "reset" && <NewPassword temporary />}
        </Save>
      ) : (
        <Save
          key="profile"
          disabled={!chosen.length}
          conflict={
            m
              ? undefined
              : t(
                  "Username already taken or department unavailable. Check the directory.",
                  "صارف کا نام پہلے سے موجود ہے یا شعبہ دستیاب نہیں۔",
                )
          }
          label={
            m
              ? t("Save changes", "تبدیلیاں محفوظ کریں")
              : t("Create account", "اکاؤنٹ بنائیں")
          }
          save={async (f, key) => {
            const data = {
              username: username || field(f, "username"),
              displayName: field(f, "displayName"),
              department: field(f, "department") || null,
              roles: chosen,
              privileges: sign,
            };
            await api(
              m ? "admin/accounts/edit" : "admin/accounts/create",
              m
                ? { ...data, version: m.version }
                : { ...data, password: f.get("password") },
              key,
            );
            finish(
              data.username +
                " · " +
                (m
                  ? t("Changes saved", "تبدیلیاں محفوظ ہوئیں")
                  : t("Account created", "اکاؤنٹ بن گیا")),
            );
          }}
        >
          {!m && (
            <label>
              {t("Username", "صارف کا نام")}
              <input
                name="username"
                required
                dir="ltr"
                maxLength={64}
                pattern={"[A-Za-z0-9_\\-]+"}
                autoComplete="off"
              />
              <small>
                {t(
                  "Use letters A–Z, numbers, hyphens or underscores. Permanent ID.",
                  "انگریزی حروف، اعداد، ہائفن یا انڈر اسکور۔ مستقل شناخت۔",
                )}
              </small>
            </label>
          )}
          <div className="fields">
            <label>
              {t("Display name", "ظاہری نام")}
              <input
                name="displayName"
                dir="auto"
                placeholder={t("Fictional only", "صرف فرضی")}
                defaultValue={m?.displayName}
                maxLength={80}
              />
            </label>
            <label>
              {t("Department", "شعبہ")}
              <select name="department" defaultValue={m?.department || ""}>
                <option value="">{t("Unassigned", "بغیر شعبہ")}</option>
                {departments.map((d) => (
                  <option value={d.id} key={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <fieldset className="role-options" disabled={self}>
            <legend>{t("Roles & permissions", "کردار اور اختیارات")}</legend>
            {roles.map((r) => (
              <label key={r}>
                <input
                  type="checkbox"
                  checked={chosen.includes(r)}
                  onChange={() => toggle(r)}
                />
                {names[r]}
              </label>
            ))}
          </fieldset>
          {!chosen.length && (
            <small>
              {t("Choose at least one role.", "کم از کم ایک کردار چنیں۔")}
            </small>
          )}
          {chosen.length > 1 && (
            <label>
              {t("Default role", "بنیادی کردار")}
              <select
                disabled={self}
                value={chosen[0]}
                onChange={(e) =>
                  assign([
                    e.target.value as Role,
                    ...chosen.filter((x) => x !== e.target.value),
                  ])
                }
              >
                {chosen.map((r) => (
                  <option key={r} value={r}>
                    {names[r]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {chosen
            .filter((r) => r === "doctor" || r === "nurse")
            .map((r) => (
              <label key={r}>
                <input
                  disabled={self}
                  type="checkbox"
                  checked={sign.includes(r)}
                  onChange={() =>
                    privilege(
                      sign.includes(r)
                        ? sign.filter((x) => x !== r)
                        : [...sign, r],
                    )
                  }
                />{" "}
                {names[r]} ·{" "}
                {t(
                  "Allow signing in the fictional charting sandbox",
                  "فرضی ریکارڈ پر دستخط کی اجازت",
                )}
              </label>
            ))}
          {self ? (
            <button type="button" onClick={() => go("/password")}>
              <KeyRound />
              {t("Change my password", "اپنا پاس ورڈ تبدیل کریں")}
            </button>
          ) : (
            <>
              {chosen.includes("admin") && (
                <div className="danger">
                  {t(
                    "Super Admin can manage all lab accounts and reset other users’ passwords.",
                    "سپر ایڈمن تمام اکاؤنٹس اور دوسرے صارفین کے پاس ورڈ تبدیل کر سکتا ہے۔",
                  )}
                </div>
              )}
              {m ? (
                <small>
                  {t(
                    "Changing roles or signing permissions ends all sessions for this user.",
                    "کردار یا دستخط کی اجازت میں تبدیلی سے تمام سیشن ختم ہوں گے۔",
                  )}
                </small>
              ) : (
                <NewPassword temporary />
              )}
            </>
          )}
        </Save>
      )}
    </>
  );
}
function DepartmentEditor({
  dept,
  count,
  finish,
}: {
  dept?: Dept;
  count: number;
  finish: (message: string) => void;
}) {
  const t = useT(),
    [remove, confirm] = useState(false);
  const title = remove
    ? t("Remove department", "شعبہ ہٹائیں")
    : dept
      ? t("Rename department", "شعبے کا نام تبدیل کریں")
      : t("Add department", "شعبہ شامل کریں");
  return (
    <>
      <h2 id="edit-title">{title}</h2>
      <Save
        key={String(remove)}
        label={remove ? t("Confirm removal", "ہٹانے کی تصدیق") : title}
        conflict={t(
          "Name taken, assigned accounts or recent edits. Check the directory.",
          "نام پہلے سے موجود ہے یا شعبے میں اکاؤنٹ ہیں۔ فہرست چیک کریں۔",
        )}
        save={async (f, key) => {
          const value = field(f, "title");
          await api(
            "admin/departments",
            dept
              ? remove
                ? { action: "remove", id: dept.id, version: dept.version }
                : { ...dept, title: value, action: "rename" }
              : { action: "create", title: value },
            key,
          );
          finish(
            (value || dept?.title) +
              " · " +
              (remove
                ? t("Removed", "ہٹا دیا گیا")
                : t("Department saved", "شعبہ محفوظ ہوگیا")),
          );
        }}
      >
        {remove ? (
          <p>{dept?.title}</p>
        ) : (
          <label>
            {t("Department name", "شعبے کا نام")}
            <input
              name="title"
              required
              maxLength={80}
              dir="auto"
              defaultValue={dept?.title}
            />
          </label>
        )}
      </Save>
      {dept &&
        (count ? (
          <small>
            {t(
              "Reassign all accounts before removing this department.",
              "شعبہ ہٹانے سے پہلے تمام اکاؤنٹس دوسرے شعبے میں منتقل کریں۔",
            )}
          </small>
        ) : (
          <button onClick={() => confirm(!remove)}>
            {remove
              ? t("Cancel", "منسوخ کریں")
              : t("Remove department", "شعبہ ہٹائیں")}
          </button>
        ))}
    </>
  );
}
function Modal({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    t = useT();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="account-modal"
      ref={ref}
      aria-labelledby="edit-title"
      onCancel={close}
    >
      <button
        type="button"
        className="close"
        aria-label={t("Close", "بند کریں")}
        onClick={close}
      >
        <X />
      </button>
      {children}
    </dialog>
  );
}
export function Accounts({ user }: { user: Identity }) {
  const t = useT(),
    names = useRoleNames();
  const { data, notice, refresh } = useLoad<Directory>("admin/directory");
  const [editor, open] = useState<Editor>(),
    [message, report] = useState(""),
    [depts, tab] = useState(false),
    [query, search] = useState(""),
    [role, filter] = useState(""),
    [dept, group] = useState(""),
    [state, status] = useState("");
  const members = data?.members || [],
    departments = data?.departments || [];
  const titles = new Map(departments.map((d) => [d.id, d.title]));
  const count = (id: string) =>
    members.filter((m) => m.department === id).length;
  const results = members.filter(
    (m) =>
      (!role || m.roles.includes(role as Role)) &&
      (!dept || (m.department || "none") === dept) &&
      (!state ||
        (state === "pending"
          ? m.resetRequired
          : (state === "enabled") === m.enabled)) &&
      [m.username, m.displayName, m.department && titles.get(m.department)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const clear = () => {
    search("");
    filter("");
    group("");
    status("");
  };
  const finish = (message: string) => {
    open(undefined);
    report(message);
    refresh();
    clear();
  };
  const add = depts
    ? t("Add department", "شعبہ شامل کریں")
    : t("Create account", "اکاؤنٹ بنائیں");
  return (
    <section className="account-directory">
      <div className="directory-head">
        <div>
          <h2>{t("Super Admin", "سپر ایڈمن")}</h2>
          <p>
            {t(
              "Manage access for the local lab. Use fictional details only.",
              "مقامی لیب کی رسائی کا انتظام کریں۔ صرف فرضی معلومات استعمال کریں۔",
            )}
          </p>
        </div>
        <button
          className="primary"
          disabled={!data}
          onClick={() =>
            open(depts ? { kind: "department", count: 0 } : { kind: "account" })
          }
        >
          {depts ? <Plus /> : <UserPlus />}
          {add}
        </button>
      </div>
      {notice}
      {message && (
        <div className="success row" role="status">
          <ShieldCheck />
          {message}
        </div>
      )}
      {data && (
        <div className="directory-table">
          <div className="directory-tabs">
            <button
              aria-pressed={!depts}
              onClick={() => {
                tab(false);
                report("");
              }}
            >
              <UsersRound />
              {t("Accounts", "اکاؤنٹس")} · {members.length}
            </button>
            <button
              aria-pressed={depts}
              onClick={() => {
                tab(true);
                report("");
              }}
            >
              <Building2 />
              {t("Departments", "شعبے")} · {departments.length}
            </button>
            <button
              aria-label={t("Refresh", "تازہ کریں")}
              onClick={() => {
                report("");
                refresh();
              }}
            >
              <RefreshCw />
            </button>
          </div>
          {depts ? (
            <>
              {departments.map((d) => (
                <div key={d.id} className="department-row">
                  <strong dir="auto">{d.title}</strong>
                  <span>
                    {count(d.id)} {t("accounts", "اکاؤنٹس")}
                  </span>
                  <button
                    onClick={() =>
                      open({ kind: "department", dept: d, count: count(d.id) })
                    }
                  >
                    {t("Manage", "انتظام")}
                    <ChevronRight />
                  </button>
                </div>
              ))}
              {!departments.length && (
                <p className="empty">
                  {t(
                    "No departments yet. Add a department, then assign accounts in Profile & roles.",
                    "ابھی کوئی شعبہ نہیں ہے۔ شعبہ شامل کریں اور اکاؤنٹس سے جوڑیں۔",
                  )}
                </p>
              )}
            </>
          ) : (
            <>
              <div className="directory-filters">
                <label>
                  <Search />
                  <input
                    type="search"
                    aria-label={t("Search accounts", "اکاؤنٹ تلاش کریں")}
                    placeholder={t(
                      "Search name, ID or department",
                      "نام، شناخت یا شعبہ",
                    )}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <select
                  aria-label={t("Filter by role", "کردار چنیں")}
                  value={role}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">{t("All roles", "تمام کردار")}</option>
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {names[r]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t("Filter by department", "شعبہ چنیں")}
                  value={dept}
                  onChange={(e) => group(e.target.value)}
                >
                  <option value="">{t("All departments", "تمام شعبے")}</option>
                  <option value="none">{t("Unassigned", "بغیر شعبہ")}</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t("Filter by status", "حالت چنیں")}
                  value={state}
                  onChange={(e) => status(e.target.value)}
                >
                  <option value="">{t("All statuses", "تمام حالتیں")}</option>
                  <option value="enabled">{t("Enabled", "فعال")}</option>
                  <option value="disabled">{t("Disabled", "غیر فعال")}</option>
                  <option value="pending">
                    {t("Password change due", "پاس ورڈ تبدیلی باقی")}
                  </option>
                </select>
              </div>
              <div className="account-row labels">
                <span>
                  {t("Account", "اکاؤنٹ")} ({results.length})
                </span>
                <span>{t("Roles", "کردار")}</span>
                <span>{t("Department", "شعبہ")}</span>
                <span>{t("Status", "حالت")}</span>
              </div>
              {results.map((m) => (
                <div key={m.username} className="account-row">
                  <div className="member-id">
                    <span aria-hidden="true">
                      {(m.displayName || m.username).slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <strong>
                        <bdi>{m.displayName || m.username}</bdi>
                      </strong>
                      {user.actor === m.username && (
                        <small> · {t("You", "آپ")}</small>
                      )}
                      {m.displayName && <small dir="ltr">@{m.username}</small>}
                    </div>
                  </div>
                  <div>
                    {m.roles.map((r) => names[r]).join(" · ")}
                    {m.privileges.length > 0 && (
                      <small>
                        {t("Sandbox signing", "فرضی دستخط")} ·{" "}
                        {m.privileges.map((p) => names[p]).join(", ")}
                      </small>
                    )}
                  </div>
                  <span>
                    {m.department
                      ? titles.get(m.department)
                      : t("Unassigned", "بغیر شعبہ")}
                  </span>
                  <div>
                    <span className={m.enabled ? "badge" : "badge danger"}>
                      {m.enabled
                        ? t("Enabled", "فعال")
                        : t("Disabled", "غیر فعال")}
                    </span>
                    {m.resetRequired && (
                      <small>
                        {t("Password change due", "پاس ورڈ تبدیلی باقی")}
                      </small>
                    )}
                  </div>
                  <button
                    aria-label={t("Manage ", "انتظام ") + m.username}
                    onClick={() => open({ kind: "account", member: m })}
                  >
                    {t("Manage", "انتظام")}
                    <ChevronRight />
                  </button>
                </div>
              ))}
              {!results.length && (
                <div className="empty">
                  <p>{t("No matching accounts.", "کوئی اکاؤنٹ نہیں ملا۔")}</p>
                  <button onClick={clear}>
                    {t("Clear filters", "فلٹر ہٹائیں")}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {editor && (
        <Modal close={() => open(undefined)}>
          {editor.kind === "account" ? (
            <MemberEditor
              member={editor.member}
              departments={departments}
              self={editor.member?.username === user.actor}
              finish={finish}
            />
          ) : (
            <DepartmentEditor
              dept={editor.dept}
              count={editor.count}
              finish={finish}
            />
          )}
        </Modal>
      )}
    </section>
  );
}
