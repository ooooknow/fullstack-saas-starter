import { t } from "@starter/i18n";
import { Badge, Button, Card } from "@starter/ui";
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const MODULES = [
  { key: "admin.users" as const, desc: "管理注册用户、人工升级 Pro 套餐与配额查询" },
  { key: "admin.billing" as const, desc: "审查 Stripe / 微信支付 Webhook 幂等日志" },
  { key: "admin.queues" as const, desc: "监控 BullMQ 异步解析队列与失败任务重试" },
];

function AdminApp() {
  const [active, setActive] = useState<string>("admin.users");
  return (
    <div className="flex min-h-screen">
      <aside className="w-60 border-r border-slate-200 bg-white p-4">
        <div className="mb-6 flex items-center justify-between">
          <span className="font-bold">{t("zh", "admin.title")}</span>
          <Badge>Vite SPA</Badge>
        </div>
        <nav className="space-y-1">
          {MODULES.map((m) => (
            <Button
              key={m.key}
              variant={active === m.key ? "primary" : "ghost"}
              className="w-full justify-start"
              onClick={() => setActive(m.key)}
            >
              {t("zh", m.key)}
            </Button>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-6">
        <div className="grid gap-4 md:grid-cols-3">
          {MODULES.map((m) => (
            <Card key={m.key}>
              <h2 className="font-semibold">{t("zh", m.key)}</h2>
              <p className="mt-2 text-sm text-slate-600">{m.desc}</p>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AdminApp />
    </StrictMode>,
  );
}
