import type { AppData, BudgetVersion, Subscription, Transaction } from '../types/finance';
import {
  computeCarryOver,
  computeMonthMetrics,
} from './calculations';
import { formatINR } from './dates';

export const DEMO_SIMULATED_DATE = '2026-12-20';

export function createDemoData(): AppData {
  const budgetVersions: BudgetVersion[] = [
    {
      effectiveMonth: '2026-10',
      overallMonthly: 22000,
      byCategory: {
        Food: 6500,
        Rent: 6000,
        Travel: 3000,
        Shopping: 3000,
        Bills: 2000,
        Other: 1500,
      },
    },
  ];

  const subscriptions: Subscription[] = [
    {
      id: 'sub_netflix',
      name: 'Netflix India',
      amount: 149,
      billingCycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-22',
      status: 'Active',
      isUpiAutoPay: true,
      isFreeTrial: false,
    },
    {
      id: 'sub_spotify',
      name: 'Spotify Premium',
      amount: 119,
      billingCycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-25',
      status: 'Active',
      isUpiAutoPay: true,
      isFreeTrial: false,
    },
    {
      id: 'sub_youtube',
      name: 'YouTube Premium',
      amount: 149,
      billingCycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2027-01-05',
      status: 'Active',
      isUpiAutoPay: false,
      isFreeTrial: false,
    },
    {
      id: 'sub_swiggy_one',
      name: 'Swiggy One',
      amount: 99,
      billingCycle: 'Monthly',
      category: 'Food',
      nextRenewalDate: '2026-12-24',
      status: 'Active',
      isUpiAutoPay: false,
      isFreeTrial: true,
    },
    {
      id: 'sub_amazon_prime',
      name: 'Amazon Prime',
      amount: 1499,
      billingCycle: 'Yearly',
      category: 'Shopping',
      nextRenewalDate: '2027-02-10',
      status: 'Active',
      isUpiAutoPay: false,
      isFreeTrial: false,
    },
    {
      id: 'sub_jiohotstar',
      name: 'JioHotstar',
      amount: 149,
      billingCycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-28',
      status: 'Paused',
      isUpiAutoPay: false,
      isFreeTrial: false,
    },
  ];

  const transactions: Transaction[] = [
    // --- October 2026 (Income 45,000 | Expenses EXACTLY 20,500) ---
    { id: 'oct_inc', date: '2026-10-01', type: 'income', category: 'Income', amount: 45000, note: 'Monthly Salary' },
    { id: 'oct_rent', date: '2026-10-02', type: 'expense', category: 'Rent', amount: 6000, note: 'Monthly Rent', isRecurring: true },
    { id: 'oct_jio', date: '2026-10-05', type: 'expense', category: 'Bills', amount: 799, note: 'JioFiber', isRecurring: true },
    { id: 'oct_elec', date: '2026-10-12', type: 'expense', category: 'Bills', amount: 620, note: 'Electricity' },
    { id: 'oct_f1', date: '2026-10-04', type: 'expense', category: 'Food', amount: 580, note: 'Zomato Dinner' },
    { id: 'oct_f2', date: '2026-10-09', type: 'expense', category: 'Food', amount: 420, note: 'Swiggy Lunch' },
    { id: 'oct_f3', date: '2026-10-14', type: 'expense', category: 'Food', amount: 2150, note: 'Blinkit Groceries' },
    { id: 'oct_f4', date: '2026-10-19', type: 'expense', category: 'Food', amount: 490, note: 'Zepto Snacks' },
    { id: 'oct_f5', date: '2026-10-25', type: 'expense', category: 'Food', amount: 260, note: 'Chai & Bakery' },
    { id: 'oct_f6', date: '2026-10-29', type: 'expense', category: 'Food', amount: 1500, note: 'Zomato Weekend Order' },
    { id: 'oct_t1', date: '2026-10-06', type: 'expense', category: 'Travel', amount: 900, note: 'Metro Smart Card' },
    { id: 'oct_t2', date: '2026-10-15', type: 'expense', category: 'Travel', amount: 320, note: 'Rapido Office Ride' },
    { id: 'oct_t3', date: '2026-10-22', type: 'expense', category: 'Travel', amount: 1450, note: 'Uber Airport Drop' },
    { id: 'oct_s1', date: '2026-10-11', type: 'expense', category: 'Shopping', amount: 1899, note: 'Myntra Kurta Set' },
    { id: 'oct_s2', date: '2026-10-23', type: 'expense', category: 'Shopping', amount: 1212, note: 'Amazon Home Basics' },
    { id: 'oct_o1', date: '2026-10-18', type: 'expense', category: 'Other', amount: 1100, note: 'Pharmacy & Essentials' },
    { id: 'oct_o2', date: '2026-10-27', type: 'expense', category: 'Other', amount: 800, note: 'Barber & Grooming' },

    // --- November 2026 (Income 45,000 | Expenses EXACTLY 21,100) ---
    { id: 'nov_inc', date: '2026-11-01', type: 'income', category: 'Income', amount: 45000, note: 'Monthly Salary' },
    { id: 'nov_rent', date: '2026-11-02', type: 'expense', category: 'Rent', amount: 6000, note: 'Monthly Rent', isRecurring: true },
    { id: 'nov_jio', date: '2026-11-05', type: 'expense', category: 'Bills', amount: 799, note: 'JioFiber', isRecurring: true },
    { id: 'nov_elec', date: '2026-11-13', type: 'expense', category: 'Bills', amount: 710, note: 'Electricity' },
    { id: 'nov_f1', date: '2026-11-03', type: 'expense', category: 'Food', amount: 540, note: 'Swiggy Biryani' },
    { id: 'nov_f2', date: '2026-11-08', type: 'expense', category: 'Food', amount: 2480, note: 'Blinkit Monthly Staples' },
    { id: 'nov_f3', date: '2026-11-14', type: 'expense', category: 'Food', amount: 890, note: 'Zomato Friday Meal' },
    { id: 'nov_f4', date: '2026-11-18', type: 'expense', category: 'Food', amount: 380, note: 'Zepto Coffee & Milk' },
    { id: 'nov_f5', date: '2026-11-24', type: 'expense', category: 'Food', amount: 210, note: 'Chai Point Stop' },
    { id: 'nov_f6', date: '2026-11-28', type: 'expense', category: 'Food', amount: 1350, note: 'Swiggy Family Dinner' },
    { id: 'nov_t1', date: '2026-11-04', type: 'expense', category: 'Travel', amount: 1000, note: 'Metro Pass Topup' },
    { id: 'nov_t2', date: '2026-11-11', type: 'expense', category: 'Travel', amount: 280, note: 'Rapido Auto Commute' },
    { id: 'nov_t3', date: '2026-11-20', type: 'expense', category: 'Travel', amount: 1120, note: 'Ola Evening Cab' },
    { id: 'nov_s1', date: '2026-11-10', type: 'expense', category: 'Shopping', amount: 1199, note: 'Flipkart Earbuds Case' },
    { id: 'nov_s2', date: '2026-11-22', type: 'expense', category: 'Shopping', amount: 2462, note: 'Amazon Winter Jacket' },
    { id: 'nov_o1', date: '2026-11-16', type: 'expense', category: 'Other', amount: 1000, note: 'Clinic Checkup' },
    { id: 'nov_o2', date: '2026-11-26', type: 'expense', category: 'Other', amount: 680, note: 'Laundry & Dryclean' },

    // --- December 2026 up to 20th (Income 45,000 | Expenses EXACTLY 18,309) ---
    // Food 5,460 | Rent 6,000 | Travel 1,620 | Shopping 3,180 | Bills 1,449 | Other 600
    { id: 'dec_inc', date: '2026-12-01', type: 'income', category: 'Income', amount: 45000, note: 'Monthly Salary' },
    { id: 'dec_rent', date: '2026-12-02', type: 'expense', category: 'Rent', amount: 6000, note: 'Monthly Rent', isRecurring: true },
    { id: 'dec_jio', date: '2026-12-05', type: 'expense', category: 'Bills', amount: 799, note: 'JioFiber', isRecurring: true },
    { id: 'dec_elec', date: '2026-12-12', type: 'expense', category: 'Bills', amount: 650, note: 'Electricity' },
    { id: 'dec_f1', date: '2026-12-03', type: 'expense', category: 'Food', amount: 120, note: 'Chai & Bun Maska' },
    { id: 'dec_f2', date: '2026-12-04', type: 'expense', category: 'Food', amount: 1840, note: 'Blinkit Groceries' },
    { id: 'dec_f3', date: '2026-12-06', type: 'expense', category: 'Food', amount: 280, note: 'Zomato Lunch Bowl' },
    { id: 'dec_f4', date: '2026-12-08', type: 'expense', category: 'Food', amount: 260, note: 'Swiggy Rolls' },
    { id: 'dec_f5', date: '2026-12-10', type: 'expense', category: 'Food', amount: 190, note: 'Zepto Morning Milk' },
    { id: 'dec_f6', date: '2026-12-11', type: 'expense', category: 'Food', amount: 720, note: 'Zomato Biryani' },
    { id: 'dec_f7', date: '2026-12-13', type: 'expense', category: 'Food', amount: 240, note: 'Swiggy South Indian' },
    { id: 'dec_f8', date: '2026-12-15', type: 'expense', category: 'Food', amount: 150, note: 'Chai Tapri Evening' },
    { id: 'dec_f9', date: '2026-12-16', type: 'expense', category: 'Food', amount: 1180, note: 'Zomato Dinner Party' },
    { id: 'dec_f10', date: '2026-12-18', type: 'expense', category: 'Food', amount: 230, note: 'Zepto Late Snacks' },
    { id: 'dec_f11', date: '2026-12-19', type: 'expense', category: 'Food', amount: 250, note: 'Swiggy Idli Breakfast' },
    { id: 'dec_t1', date: '2026-12-03', type: 'expense', category: 'Travel', amount: 600, note: 'Metro Card Recharge' },
    { id: 'dec_t2', date: '2026-12-09', type: 'expense', category: 'Travel', amount: 180, note: 'Rapido Bike Taxi' },
    { id: 'dec_t3', date: '2026-12-14', type: 'expense', category: 'Travel', amount: 490, note: 'Ola Cab to Indiranagar' },
    { id: 'dec_t4', date: '2026-12-18', type: 'expense', category: 'Travel', amount: 350, note: 'Uber Return Ride' },
    { id: 'dec_s1', date: '2026-12-07', type: 'expense', category: 'Shopping', amount: 1490, note: 'Myntra Cotton Shirt' },
    { id: 'dec_s2', date: '2026-12-15', type: 'expense', category: 'Shopping', amount: 1090, note: 'Amazon Desk Lamp' },
    { id: 'dec_s3', date: '2026-12-19', type: 'expense', category: 'Shopping', amount: 600, note: 'Flipkart Phone Charger' },
    { id: 'dec_o1', date: '2026-12-10', type: 'expense', category: 'Other', amount: 350, note: 'Medical Store' },
    { id: 'dec_o2', date: '2026-12-17', type: 'expense', category: 'Other', amount: 250, note: 'Haircut' },
  ];

  return { transactions, subscriptions, budgetVersions };
}

/**
 * Runs acceptance test assertions in development mode only right after demo data loads.
 */
export function runDevAcceptanceAssertions(data: AppData, today: string): void {
  if (!import.meta.env.DEV) return;
  const metrics = computeMonthMetrics(data, today);

  const food = metrics.categoryMetrics.find((c) => c.category === 'Food');
  const shopping = metrics.categoryMetrics.find((c) => c.category === 'Shopping');
  const rent = metrics.categoryMetrics.find((c) => c.category === 'Rent');

  console.assert(metrics.carryOver === 2400, `Carry-over expected 2400, got ${metrics.carryOver}`);
  console.assert(metrics.effectiveBudget === 24400, `Effective budget expected 24400, got ${metrics.effectiveBudget}`);
  console.assert(metrics.spentThisMonth === 18309, `Spent expected 18309, got ${metrics.spentThisMonth}`);
  console.assert(metrics.remaining === 6091, `Remaining expected 6091, got ${metrics.remaining}`);
  console.assert(metrics.safeToSpendToday === 507, `Safe-to-Spend expected 507, got ${metrics.safeToSpendToday}`);
  console.assert(metrics.reserved === 367, `Reserved expected 367, got ${metrics.reserved}`);
  console.assert(metrics.safeToSpendAfterBills === 477, `After upcoming bills expected 477, got ${metrics.safeToSpendAfterBills}`);
  console.assert(Math.round(metrics.forecast) === 25280, `Forecast expected 25280, got ${metrics.forecast}`);
  console.assert(
    metrics.forecastAlert.percentage === 100 &&
      metrics.forecastAlert.overPctLabel === '4%' &&
      metrics.forecastAlert.overAmount === 880,
    `Forecast alert expected 4% over allocated budget (+₹880), got ${metrics.forecastAlert.overPctLabel} (+₹${metrics.forecastAlert.overAmount})`
  );
  console.assert(
    food?.alert.percentage === 84 && food.alert.label === 'Warning',
    `Food expected 84% Warning, got ${food?.alert.percentage}% ${food?.alert.label}`
  );
  console.assert(
    shopping?.alert.percentage === 100 &&
      shopping.alert.label === 'Exceeded' &&
      shopping.alert.isOverBudget &&
      shopping.alert.overPctLabel === '6%' &&
      shopping.alert.overAmount === 180,
    `Shopping expected Exceeded · 6% over budget (+₹180), got ${shopping?.alert.percentage}% ${shopping?.alert.overPctLabel} (+₹${shopping?.alert.overAmount})`
  );
  console.assert(
    rent?.alert.percentage === 100 &&
      rent.alert.label === 'Exceeded' &&
      rent.alert.isLimitReached,
    `Rent expected Exceeded · 100% used (limit reached), got ${rent?.alert.percentage}% ${rent?.alert.label} isLimitReached=${rent?.alert.isLimitReached}`
  );
  console.assert(Math.round(metrics.monthlyBurn) === 641, `Monthly Burn expected 641, got ${metrics.monthlyBurn}`);
  console.assert(Math.round(metrics.annualSavings) === 1788, `Annual Savings expected 1788, got ${metrics.annualSavings}`);

  // Verify carry-over into Nov was +1500
  const novCarry = computeCarryOver(data.transactions, data.budgetVersions, '2026-11');
  console.assert(novCarry === 1500, `Nov carry expected ${formatINR(1500)}, got ${formatINR(novCarry)}`);
}
