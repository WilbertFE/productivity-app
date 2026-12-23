import { listCategories } from "@/lib/data/money/categories";
import { getMoneySettings } from "@/lib/data/money/settings";
import { listWallets } from "@/lib/data/money/wallets";
import { requireSession } from "@/lib/session";
import { CategoriesCard } from "../components/categories-card";
import { CycleCard } from "../components/cycle-card";
import { WalletsCard } from "../components/wallets-card";

export default async function MoneySettingsPage() {
  const { userId } = await requireSession();
  const [settings, wallets, categories] = await Promise.all([getMoneySettings(userId), listWallets(userId), listCategories(userId)]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Money settings</h1>
      <CycleCard cycleStartDay={settings.cycleStartDay} monthlyIncome={settings.monthlyIncome} />
      <WalletsCard wallets={wallets} />
      <CategoriesCard categories={categories} />
    </div>
  );
}
