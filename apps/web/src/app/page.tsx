import { t } from "@starter/i18n";
import { Badge, Button, Card } from "@starter/ui";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-4 py-8 md:px-8">
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold">{t("zh", "app.title")}</span>
          <Badge variant="info">PC + H5</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/login">
            <Button variant="ghost" size="sm">
              {t("zh", "auth.login")}
            </Button>
          </Link>
          <Link href="/register">
            <Button size="sm">{t("zh", "auth.register")}</Button>
          </Link>
        </div>
      </header>

      <section className="my-12 grid gap-6 md:grid-cols-2">
        <Card className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight">{t("zh", "app.tagline")}</h1>
          <p className="text-sm text-slate-600">
            Next.js 16 App Router 响应式一体（PC 桌面工作台 + H5 移动适配），与 Fastify 5 + Drizzle
            后端及 Vite 8 独立运营后台 100% 共享 Zod 4 契约。
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard">
              <Button size="sm">进入控制台</Button>
            </Link>
            <Link href="/login">
              <Button variant="secondary" size="sm">
                登录体验
              </Button>
            </Link>
          </div>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">商业全栈底座已就绪（B1 + B2）</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li>• `@starter/contract` — Zod 4 契约与错误码真源</li>
            <li>• `@starter/api-client` — 单飞 401 刷新锁 + GET/POST SSE 帧解析</li>
            <li>• `@starter/ui` — 商业组件套件（AppShell / Modal / DataTable / Toast）</li>
            <li>• Auth + Lua 配额 + Storage Port + AI SDK v7 + SSRF 安全抓取 + BullMQ/SSE</li>
          </ul>
        </Card>
      </section>

      <footer className="border-t border-slate-200 pt-4 text-center text-xs text-slate-500">
        Powered by Turborepo · Fastify 5 · Drizzle ORM · Next.js 16 · Tailwind 4 · Biome 2
      </footer>
    </main>
  );
}
