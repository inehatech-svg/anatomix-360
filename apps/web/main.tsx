import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Languages,
  LogOut,
  Moon,
  Sun,
  ArrowUpRight,
  Boxes,
  BookOpen,
  Users,
  Activity,
  ClipboardList,
  Shield,
  KeyRound,
  UsersRound,
  FileCheck,
  ScanLine,
  type LucideIcon,
} from "lucide-react";
import {
  type Identity,
  type Role,
  readers,
  staff,
  roles,
} from "../../packages/core";
import {
  Locale,
  api,
  go,
  field,
  Action,
  Brand,
  Wave,
  useT,
  useLoad,
} from "./client";
import "@fontsource-variable/inter";
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "./style.css";
import "./atlas.css";
import { Clinical } from "./Clinical";
import { Teaching } from "./Teaching";
import "./print.css";
import { GeometryReview } from "./GeometryReview";
import { Library } from "./Library";
import { Atlas } from "./Atlas";
import { Accounts, PasswordPage } from "./Accounts";
function Login({
  enter,
  changed,
}: {
  enter: (u: Identity) => void;
  changed: boolean;
}) {
  const t = useT();
  return (
    <main className="login">
      <section className="hero">
        <Brand />
        <div>
          <span className="eyebrow">IBN-E-ZAMAN HOSPITAL</span>
          <h1>
            {t("Anatomy lab &", "علمِ تشریح اور")}
            <br />
            <em>{t("learning studio.", "تدریسی مرکز")}</em>
          </h1>
          <p>
            {t(
              "Explore anatomy, lead a class or practice a supervised assessment.",
              "تشریح الاعضا کا مطالعہ کریں، کلاس پڑھائیں یا نگرانی میں مشق کریں۔",
            )}
          </p>
        </div>
        <Wave />
        <small>01 / 03　 ATLAS　 ·　 EDUCATION　 ·　 SIMULATION</small>
      </section>
      <section className="access">
        <div>
          <span className="badge">{t("Local development", "مقامی تجربہ")}</span>
          <h2>{t("Sign in", "سائن ان")}</h2>
          {changed && (
            <div role="status" className="password-notice">
              {t(
                "Password changed. Sign in again with your new password.",
                "پاس ورڈ تبدیل ہوگیا۔ دوبارہ سائن ان کریں۔",
              )}
            </div>
          )}
          <p>
            {t(
              "Use your local lab account to continue.",
              "اپنا مقامی اکاؤنٹ استعمال کریں۔",
            )}
          </p>
          <Action
            label={t("Enter workspace", "شروع کریں")}
            submit={async (f) => {
              enter(
                await api("login", {
                  org: "lab",
                  actor: field(f, "actor"),
                  password: String(f.get("password") ?? ""),
                  role: field(f, "role") || undefined,
                }),
              );
              go("/workspace");
            }}
          >
            <label>
              {t("Username", "صارف")}
              <input
                required
                autoComplete="username"
                name="actor"
                placeholder="username"
              />
            </label>
            <label>
              {t("Password", "پاس ورڈ")}
              <input
                required
                minLength={12}
                maxLength={128}
                type="password"
                name="password"
                autoComplete="current-password"
              />
            </label>
            <label>
              {t("Role", "کردار")}
              <select name="role">
                <option value="">{t("Default role", "بنیادی کردار")}</option>
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          </Action>
          <p>
            {t(
              "Forgot your password? Ask a lab administrator to reset it.",
              "پاس ورڈ بھول گئے؟ لیب منتظم سے رابطہ کریں۔",
            )}
          </p>
          <aside>
            <Shield size={19} />
            {t(
              "Synthetic data only. Never enter real patient or student information.",
              "صرف فرضی ڈیٹا۔ مریض یا طالب علم کی اصل معلومات درج نہ کریں۔",
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
function Audit() {
  const a = useLoad<
    {
      actor: string;
      at: string;
      id: string;
      action: string;
      outcome: string;
      entity: string | null;
      reason: string | null;
    }[]
  >("audit");
  return (
    <>
      <h2>Audit · 200</h2>
      {a.notice}
      {a.data?.map((r) => (
        <article key={r.id}>
          {new Date(r.at).toLocaleString()} · {r.actor} · {r.action} ·{" "}
          {r.outcome}
          {r.action.startsWith("admin/") && r.entity && (
            <p>
              {r.entity} · {r.reason}
            </p>
          )}
        </article>
      ))}
    </>
  );
}
function Workspace({ user, path }: { user: Identity; path: string }) {
  const t = useT();
  const links: [string, string, string, LucideIcon, Role[]][] = [
    [
      "accounts",
      t("Super Admin", "سپر ایڈمن"),
      t("Accounts, departments & permissions", "اکاؤنٹس، شعبے اور اختیارات"),
      UsersRound,
      ["admin"],
    ],
    [
      "atlas",
      t("Anatomy atlas", "تشریح الاعضا"),
      t("Reference models & layers", "نمونے اور تہیں"),
      Boxes,
      readers,
    ],
    [
      "learn",
      t("Library", "کتب خانہ"),
      t("Knowledge & mechanisms", "علم اور افعال"),
      BookOpen,
      readers,
    ],
    [
      "classroom",
      t("Classroom", "کمرہ جماعت"),
      t("Lessons & assessments", "اسباق اور امتحان"),
      Users,
      ["student", "instructor"],
    ],
    [
      "simulation",
      t("Simulation", "مشق"),
      t("Fictional case practice", "فرضی صورت حال"),
      Activity,
      readers,
    ],
    [
      "clinical",
      t("Charting sandbox", "فرضی طبی ریکارڈ"),
      t("Synthetic encounters only", "صرف فرضی مریض"),
      ClipboardList,
      [...staff, "reception"],
    ],
    [
      "admin",
      t("Inventory", "فہرست"),
      t("Asset coverage & release gates", "وسائل اور اجازت"),
      ScanLine,
      ["admin", "platform"],
    ],
    [
      "geometry",
      t("Mesh inspection", "جیومیٹری کا جائزہ"),
      t(
        "Unreviewed · technical checks only",
        "غیر منظور شدہ · صرف تکنیکی جانچ",
      ),
      ScanLine,
      ["reviewer"],
    ],
    [
      "review",
      t("Editorial review", "مواد کا جائزہ"),
      t("Revisions & sources", "نظر ثانی اور ذرائع"),
      FileCheck,
      ["reviewer", "instructor"],
    ],
    [
      "audit",
      t("Audit trail", "سرگرمیوں کا ریکارڈ"),
      t("Institution events", "ادارے کے واقعات"),
      Shield,
      ["auditor"],
    ],
  ];
  const permitted = links.filter((a) => a[4].includes(user.role)),
    current = permitted.find((x) => x[0] === path.split("/")[1]);
  return (
    <main className="shell">
      <nav>
        <button onClick={() => go("/workspace")}>
          {t("Workspace", "مرکز")}
        </button>{" "}
        / {current?.[1] || t("Overview", "جائزہ")}{" "}
        <span className="badge">
          {t(
            "Synthetic only · Live care off",
            "صرف فرضی ڈیٹا · حقیقی استعمال بند",
          )}
        </span>
      </nav>
      {path === "/workspace" ? (
        <>
          <section className="welcome">
            <Wave />
            <span className="eyebrow">
              {user.role}　/　{user.actor}
            </span>
            <h1>{t("Choose a workspace", "اپنا شعبہ چنیں")}</h1>
            <p>
              {t(
                "Ibn-e-Zaman Hospital and Medical Institute",
                "ابن زمان ہسپتال اور میڈیکل انسٹی ٹیوٹ",
              )}
            </p>
          </section>
          <div className="cards">
            {permitted.map(([key, title, sub, Icon]) => (
              <button className="card" key={key} onClick={() => go("/" + key)}>
                <Icon />
                <ArrowUpRight />
                <strong>{title}</strong>
                <span>{sub}</span>
              </button>
            ))}
          </div>
        </>
      ) : current?.[0] === "accounts" ? (
        <Accounts user={user} />
      ) : current?.[0] === "atlas" || current?.[0] === "admin" ? (
        <Atlas admin={current[0] === "admin"} />
      ) : current?.[0] === "geometry" ? (
        <GeometryReview />
      ) : current?.[0] === "learn" || current?.[0] === "review" ? (
        <Library role={user.role} review={current[0] === "review"} />
      ) : current?.[0] === "classroom" || current?.[0] === "simulation" ? (
        <Teaching path={path} role={user.role} />
      ) : current?.[0] === "clinical" ? (
        <Clinical role={user.role} path={path} />
      ) : current?.[0] === "audit" ? (
        <Audit />
      ) : (
        <p>{t("Module unavailable", "دستیاب نہیں")}</p>
      )}
    </main>
  );
}
function App() {
  const [user, set] = useState<Identity | null>(),
    [path, update] = useState(location.pathname),
    [ur, lang] = useState(false),
    [dark, theme] = useState(false),
    [offline, network] = useState(!navigator.onLine),
    [changed, passwordChanged] = useState(false);
  useEffect(() => {
    document.documentElement.lang = ur ? "ur" : "en";
    document.documentElement.dir = ur ? "rtl" : "ltr";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [ur, dark]);
  useEffect(() => {
    api<Identity>("me")
      .then((u) => {
        set(u);
        if (["/", "/login"].includes(location.pathname)) go("/workspace");
      })
      .catch(() => set(null));
    window.onpopstate = () => update(location.pathname);
    window.onoffline = () => network(true);
    window.ononline = () => network(false);
    window.addEventListener("expired", () => set(null));
  }, []);
  useEffect(() => {
    if (!user) return;
    const check = () => {
      if (document.hidden || !navigator.onLine) return;
      api<Identity>("me")
        .then((current) => {
          if (
            current.actor !== user.actor ||
            current.org !== user.org ||
            current.role !== user.role ||
            current.resetRequired !== user.resetRequired
          )
            location.reload();
        })
        .catch(() => {
          /* api clears expired sessions. Keep drafts on transport errors. */
        });
    };
    const timer = window.setInterval(check, 15000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [user]);
  return (
    <Locale.Provider value={ur}>
      <header className={user ? "" : "guest"}>
        {user && (
          <button onClick={() => go("/workspace")}>
            <Brand />
          </button>
        )}
        {user && (
          <span>
            {user.actor} / {user.role}
          </span>
        )}
        <button onClick={() => lang(!ur)}>
          <Languages size={17} />
          {ur ? "English" : "اردو"}
        </button>
        <button aria-label="Theme" onClick={() => theme(!dark)}>
          {dark ? <Sun /> : <Moon />}
        </button>
        {user && !user.resetRequired && (
          <button
            title={ur ? "پاس ورڈ تبدیل کریں" : "Change password"}
            aria-label={ur ? "پاس ورڈ تبدیل کریں" : "Change password"}
            onClick={() => go("/password")}
          >
            <KeyRound />
          </button>
        )}
        {user && (
          <button
            aria-label="Sign out"
            onClick={async () => {
              try {
                await api("logout");
                set(null);
                go("/login");
              } catch {
                network(true);
              }
            }}
          >
            <LogOut />
          </button>
        )}
      </header>
      {offline && (
        <div role="alert">
          {ur
            ? "رابطہ منقطع ہے۔ مقامی ہنگامی طریقۂ کار استعمال کریں۔"
            : "Connection unavailable. Use local emergency and downtime procedures."}
        </div>
      )}
      {user === undefined ? (
        <p>…</p>
      ) : user && (user.resetRequired || path === "/password") ? (
        <PasswordPage
          user={user}
          done={() => {
            set(null);
            passwordChanged(true);
            go("/login");
          }}
        />
      ) : user ? (
        <Workspace key={path} path={path} user={user} />
      ) : (
        <Login
          changed={changed}
          enter={(u) => {
            passwordChanged(false);
            set(u);
          }}
        />
      )}
    </Locale.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
