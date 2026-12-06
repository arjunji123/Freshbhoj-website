/**
 * KEEP IN SYNC: this file exists twice with identical content, the customer app
 * (`freshbhoj app/src/features/profile/data/whatsNew.ts`) and the website
 * (`Freshbhoj-website/lib/whatsNew.ts`). When you add or edit an update, change BOTH files.
 */
/**
 * "What's New" — the changelog customers see under Profile → What's New.
 *
 * HOW TO ADD AN UPDATE: put a new entry at the TOP of `WHATS_NEW` (newest first) — or add items to the
 * current month's entry. Write for customers, in plain simple English: what is new and why it helps them.
 * No technical words. Every time we ship something customers can see, add a line here.
 */
export type UpdateTag = 'new' | 'better';

export interface UpdateItem {
  tag: UpdateTag;
  title: string;
  /** One or two short, friendly sentences. */
  text: string;
}

export interface MonthUpdates {
  /** `YYYY-MM` — used for ordering and to print the month heading. */
  month: string;
  /** Short headline for the month. */
  headline: string;
  items: UpdateItem[];
}

export const WHATS_NEW: MonthUpdates[] = [
  {
    month: '2026-12',
    headline: 'A prettier, friendlier FreshBhoj',
    items: [
      {
        tag: 'better',
        title: 'Clearer messages about your account',
        text: 'If your account is ever paused or suspended, FreshBhoj now tells you so right away instead of just signing you out.',
      },
      {
        tag: 'new',
        title: 'Fresh offers on the home screen',
        text: 'Look out for new offers and deals right on the home screen. Tap one to jump straight to it.',
      },
      {
        tag: 'new',
        title: 'See which friends joined',
        text: 'Refer & Earn now lists the friends who joined with your code and the coins you earned from each.',
      },
      {
        tag: 'better',
        title: 'Read notifications one at a time',
        text: 'Tap a notification to mark just that one as read.',
      },
      {
        tag: 'better',
        title: 'Sponsored reels are labelled',
        text: 'When a kitchen promotes a reel, you will now see a small "Sponsored" tag on it, so it is always clear.',
      },
      {
        tag: 'new',
        title: 'Dark mode',
        text: 'Easy on the eyes at night. Turn it on in Profile → App Preferences and watch the moon and stars come out.',
      },
      {
        tag: 'new',
        title: 'Tasty likes',
        text: 'Love a dish, reel or story? Tap the heart and it makes a yummy face and licks its lips.',
      },
      {
        tag: 'new',
        title: 'Swipe through stories',
        text: 'Swipe left for the next story, right to go back. Kitchens you haven’t seen yet always come first.',
      },
      {
        tag: 'new',
        title: 'Kitchen @usernames',
        text: 'Every kitchen now has its own @username, shown under its name and below its story.',
      },
      {
        tag: 'new',
        title: 'Bhoju, your food buddy',
        text: 'Ask Bhoju for meal ideas, nutrition help or how FreshBhoj works. It sits right in the bottom bar.',
      },
      {
        tag: 'new',
        title: 'This What’s New page',
        text: 'Every time we add something, you’ll find it here.',
      },
      {
        tag: 'better',
        title: 'A fresh kitchen page',
        text: 'Cleaner look, a Verified badge you can tap to see what it means, and simple icon tabs for Menu, Feed, Reviews and Plans.',
      },
      {
        tag: 'better',
        title: 'Cooking time on every dish',
        text: 'See how long a dish takes right on its card, without opening it.',
      },
      {
        tag: 'better',
        title: 'Cleaner Food Feed and reels',
        text: 'A new look for the feed, simple icons on reels and a nicer save button.',
      },
      {
        tag: 'better',
        title: 'A tidier Profile',
        text: 'Orders, Addresses, Favourites and Following now sit in one neat row.',
      },
      {
        tag: 'better',
        title: 'New FreshBhoj icon',
        text: 'A fresh logo with the little leaf, now on your home screen too.',
      },
    ],
  },
  {
    month: '2026-11',
    headline: 'Eat healthy, your way',
    items: [
      {
        tag: 'new',
        title: 'Bhoj Fit',
        text: 'Pick a goal like more protein or fewer calories and see meals that match, with calories and protein on every dish.',
      },
      {
        tag: 'better',
        title: 'Smoother and more polished',
        text: 'Lots of small fixes to make the app faster and nicer to use every day.',
      },
    ],
  },
  {
    month: '2026-10',
    headline: 'A fresh green look',
    items: [
      {
        tag: 'new',
        title: 'Fresh new colours',
        text: 'A brighter green look across the whole app, with rounder buttons and a cleaner feel.',
      },
      {
        tag: 'new',
        title: 'Notifications inbox',
        text: 'All your order updates and offers in one place, so nothing gets missed.',
      },
      {
        tag: 'new',
        title: 'Chat about your order',
        text: 'Have a question about an order? Message the kitchen right from the order page.',
      },
      {
        tag: 'better',
        title: 'Terms and Privacy, always up to date',
        text: 'Our policies now load straight from us, so you always read the latest version.',
      },
    ],
  },
  {
    month: '2026-09',
    headline: 'The full FreshBhoj app arrives',
    items: [
      {
        tag: 'new',
        title: 'Browse kitchens and dishes',
        text: 'Explore home kitchens near you, see their menus and add your favourites to the cart.',
      },
      {
        tag: 'new',
        title: 'Orders, tracking and reviews',
        text: 'Place an order, follow it all the way to your door and share what you thought.',
      },
      {
        tag: 'new',
        title: 'Meal plans (subscriptions)',
        text: 'Set up a weekly or monthly plan with a kitchen you trust. Pause or change it whenever you like.',
      },
      {
        tag: 'new',
        title: 'Wallet and FreshBhoj Coins',
        text: 'Add money to your wallet, earn coins when friends join and use them on your next order.',
      },
      {
        tag: 'new',
        title: 'Kitchen Stories and Food Feed',
        text: 'Watch kitchens cook in short stories and reels, then add the dish straight to your cart.',
      },
      {
        tag: 'new',
        title: 'Favourites and Following',
        text: 'Save dishes you love and follow kitchens to keep up with what they cook.',
      },
      {
        tag: 'new',
        title: 'Verified kitchens',
        text: 'Kitchens can now register with us and get verified, so you know who is cooking your food.',
      },
      {
        tag: 'new',
        title: 'Settings and account control',
        text: 'Manage notifications and your account, or delete your data any time.',
      },
    ],
  },
  {
    month: '2026-04',
    headline: 'Real food on the Home page',
    items: [
      {
        tag: 'better',
        title: 'Home shows real dishes',
        text: 'The Home page now fills up with real meals and kitchens instead of placeholders.',
      },
    ],
  },
  {
    month: '2026-03',
    headline: 'Sign in and get set up',
    items: [
      {
        tag: 'new',
        title: 'Sign in with your phone',
        text: 'Log in with just your mobile number and a one-time code. No passwords to remember.',
      },
      {
        tag: 'new',
        title: 'Tell us about you',
        text: 'Add your name and pick your delivery location so we show kitchens near you.',
      },
      {
        tag: 'new',
        title: 'The Home page',
        text: 'The first look at FreshBhoj’s Home: meals, kitchens and categories in one place.',
      },
    ],
  },
  {
    month: '2026-02',
    headline: 'Where it all began',
    items: [
      {
        tag: 'new',
        title: 'FreshBhoj is born',
        text: 'The first version of the app: our logo, a welcome splash and a friendly introduction to what FreshBhoj is.',
      },
    ],
  },
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** `2026-12` → `December 2026`. */
export function formatUpdateMonth(month: string): string {
  const [year, m] = month.split('-');
  return `${MONTH_NAMES[Number(m) - 1] ?? ''} ${year}`.trim();
}
