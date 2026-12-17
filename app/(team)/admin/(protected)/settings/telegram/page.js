import { notFound } from "next/navigation";
import { requireAdmin } from "../../../../../../lib/admin";
import { telegramBotConnected } from "../../../../../../lib/notifications/server";

export default async function TelegramSettings() {
  const {role}=await requireAdmin();
  if (role!=="superadmin") notFound();
  const connected=await telegramBotConnected();
  const teamConfigured=Boolean(process.env.TELEGRAM_TEAM_CHAT_ID?.trim());
  return <>
    <a className="text-link" href="/admin/settings">← Կարգավորումներ</a>
    <h1>Telegram ծանուցումներ</h1>
    <dl className="card admin-data">
      <div><dt>Բոտը միացված է</dt><dd>{connected?"Այո":"Ոչ"}</dd></div>
      <div><dt>Թիմի զրույցը կարգավորված է</dt><dd>{teamConfigured?"Այո":"Ոչ"}</dd></div>
    </dl>
  </>;
}
