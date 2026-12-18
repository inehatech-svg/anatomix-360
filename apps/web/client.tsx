import { useEffect, useState, useRef, type ReactNode } from "react";
import { Words, useT } from "./Words";
export { Locale, useT } from "./Words";
import { ArrowRight, Orbit } from "lucide-react";

export class Problem extends Error {
  constructor(public status: number) {
    super(String(status));
  }
}
export async function api<T>(
  path: string,
  body: unknown = {},
  key = crypto.randomUUID(),
): Promise<T> {
  const r = await fetch("/api/v1/" + path, {
    method: path === "me" ? "GET" : "POST",
    headers: {
      "X-Anatomix": "1",
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: path === "me" ? undefined : JSON.stringify(body),
  });
  if (!r.ok) {
    if (r.status === 401 && path !== "login")
      window.dispatchEvent(new Event("expired"));
    throw new Problem(r.status);
  }
  return r.json();
}
export const go = (path: string) => {
  history.pushState({}, "", path);
  window.dispatchEvent(new Event("popstate"));
};
export function useLoad<T>(path: string, body: unknown = {}, interval = 0) {
  const [data, set] = useState<T>(),
    [error, setError] = useState(false),
    [tick, bump] = useState(0);
  const json = JSON.stringify(body);
  useEffect(() => {
    let mounted = true,
      timer: number;
    async function read() {
      try {
        const value = await api<T>(path, JSON.parse(json));
        if (mounted) {
          set(value);
          setError(false);
        }
      } catch {
        if (mounted) setError(true);
      }
      if (interval && mounted) timer = window.setTimeout(read, interval);
    }
    read();
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [path, json, tick, interval]);
  const refresh = () => bump((n) => n + 1);
  const t = useT();
  return {
    data,
    refresh,
    error,
    notice: error ? (
      <div role="alert">
        {t(
          "Connection or access failed. Data may be stale.",
          "رابطہ یا رسائی ناکام۔ معلومات پرانی ہو سکتی ہیں۔",
        )}{" "}
        <button onClick={refresh}>{t("Retry", "دوبارہ کوشش")}</button>
      </div>
    ) : !data ? (
      <p role="status">{t("Loading…", "انتظار کریں")}</p>
    ) : null,
  };
}
export function Action({
  children,
  label,
  submit,
  reset = true,
  success,
}: {
  success?: string;
  children?: ReactNode;
  label: string;
  submit: (
    f: FormData,
    k: ReturnType<typeof crypto.randomUUID>,
  ) => Promise<unknown>;
  reset?: boolean;
}) {
  const [state, set] = useState(""),
    key = useRef(crypto.randomUUID()),
    t = useT();
  return (
    <form
      onInput={() => {
        key.current = crypto.randomUUID();
        set("draft");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        set("busy");
        try {
          await submit(new FormData(form), key.current);
          key.current = crypto.randomUUID();
          if (reset) form.reset();
          set("saved");
        } catch (err) {
          set(err instanceof Problem ? String(err.status) : "offline");
        }
      }}
    >
      <fieldset disabled={state === "busy"}>
        {children}
        <button className="primary">
          <Words text={label} />
          <ArrowRight size={16} />
        </button>
      </fieldset>
      {state && (
        <small
          role="status"
          className={["saved", "draft", "busy"].includes(state) ? "" : "danger"}
        >
          {state === "busy"
            ? t("Saving…", "محفوظ ہو رہا ہے")
            : state === "draft"
              ? t("Unsaved", "غیر محفوظ")
              : state === "saved"
                ? success || t("Saved", "محفوظ")
                : state === "409"
                  ? t(
                      "Conflict. Check recent changes and resubmit.",
                      "تبدیلیوں کا جائزہ لے کر دوبارہ بھیجیں۔",
                    )
                  : state === "401" || state === "403"
                    ? t(
                        "Check credentials or permissions.",
                        "تفصیلات یا اجازت دیکھیں۔",
                      )
                    : state === "400"
                      ? t("Check all entries.", "تفصیلات دیکھیں۔")
                      : t(
                          "Save unconfirmed. Retry or use local downtime procedure.",
                          "تصدیق نہیں ہوئی۔ مقامی طریقۂ کار استعمال کریں۔",
                        )}
        </small>
      )}
    </form>
  );
}
export const field = (f: FormData, key: string) =>
  String(f.get(key) ?? "").trim();
export function Brand() {
  return (
    <div className="brand" dir="ltr">
      <Orbit size={34} /> ANATOMIX <b>360</b>
    </div>
  );
}
export function Wave() {
  return (
    <svg
      className="wave"
      viewBox="0 0 720 460"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="flow" x1="0%" x2="95%" y1="0%" y2="40%">
          <stop stopColor="#007683" />
          <stop offset=".5" stopColor="#79ffe8" />
          <stop offset="1" stopColor="#2783ec" />
        </linearGradient>
      </defs>
      {Array.from({ length: 57 }, (_, i) => (
        <path
          key={i}
          d={`M -20 ${250 + i * 3} C 210 ${-60 + i * 11} 235 ${620 - i * 6} 465 ${222 - i * 2} S 780 ${130 + i * 6} 810 40`}
          fill="none"
          stroke="url(#flow)"
          opacity={0.32 + i / 125}
          strokeWidth=".95"
        />
      ))}
    </svg>
  );
}
