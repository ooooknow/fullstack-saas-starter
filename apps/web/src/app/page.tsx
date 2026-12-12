import { t } from "@starter/i18n";
import { Badge, Button, Card } from "@starter/ui";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-4 py-8 md:px-8">
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold">{t("zh", "app.title")}</span>
          <Badge>PC + H5</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost">{t("zh", "auth.login")}</Button>
          <Button>{t("zh", "auth.register")}</Button>
        </div>
      </header>

      <section className="my-12 grid gap-6 md:grid-cols-2">
        <Card>
          <h1 className="text-2xl font-bold tracking-tight">{t("zh", "app.tagline")}</h1>
          <p className="mt-3 text-sm text-slate-600">
            Next.js 15 App Router 响应式一体（PC 桌面工作台 + H5 移动适配），与 Fastify 5 + Drizzle
            后端及 Vite 独立运营后台 100% 共享 Zod 契约。
          </p>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">跨端共享基建已就位</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li>• `@starter/contract` — 唯一 Zod 契约与错误码源</li>
            <li>• `@starter/api-client` — 单飞 401 刷新锁 + SSE 跨 chunk 帧解析</li>
            <li>• `@starter/ui` & `@starter/i18n` — Web 与多端复用底座</li>
          </ul>
        </Card>
      </section>

      <footer className="border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
        Powered by Turborepo · Fastify 5 · Drizzle ORM · Next.js 15 · Biome
      </footer>
    </main>
  );
}
