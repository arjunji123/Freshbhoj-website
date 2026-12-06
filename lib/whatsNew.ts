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
        title: 'A fresher look in the app',
        text: 'A new handwritten welcome at sign-in, a slimmer bottom bar, and hand-drawn pictures for breakfast, lunch, dinner and snacks.',
      },
      {
        tag: 'better',
        title: 'Easier to read, day and night',
        text: 'Order tracking, your cart and the top of the home screen are now clear in both light and dark mode. After signing up, you are no longer asked to log in a second time.',
      },
      {
        tag: 'better',
        title: 'Reels and photos load instantly',
        text: 'Reels now start playing the moment you swipe, with the next few already loaded. Photos appear right away and never show up as empty boxes, even on a slow connection.',
      },
      {
        tag: 'better',
        title: 'Smoother meal plans and order progress',
        text: 'The Resume button on a paused meal plan always shows properly, and cancelled plans no longer show a next delivery. Order progress now clearly shows which steps are done and which are still to come.',
      },
      {
        tag: 'better',
        title: 'Scheduled orders show your delivery time',
        text: 'After you order for later, the confirmation now shows the day and time you picked. The Get help button and the bill total are also easier to read on small phones.',
      },
      {
        tag: 'better',
        title: 'Clearer wallet history',
        text: 'If we add or fix an amount in your wallet, it now shows as Adjustment by FreshBhoj in your history.',
      },
      {
        tag: 'new',
        title: 'Add a tip for the kitchen',
        text: 'Liked the food? Add a tip of Rs 10, 20, 50 or your own amount at checkout. The kitchen gets all of it.',
      },
      {
        tag: 'new',
        title: 'Order for later',
        text: 'Pick Deliver later at checkout and choose a day and time up to a week ahead. You can cancel for free until the kitchen starts on it.',
      },
      {
        tag: 'new',
        title: 'Get help with an order',
        text: 'Something not right? Tap Get help on your order, tell us what happened and chat with us right there.',
      },
      {
        tag: 'better',
        title: 'Clearer order tracking',
        text: 'Your order now shows each step with its time, an estimate of when it will arrive, and a clear note if it was cancelled and refunded. It refreshes by itself.',
      },
      {
        tag: 'better',
        title: 'Cart without signing in',
        text: 'On the website you can add dishes to your cart before signing in. They move to your account when you sign in.',
      },
      {
        tag: 'new',
        title: 'Offers and news in your notifications',
        text: 'Special offers and news from FreshBhoj now show up in your notifications under a new Offers tab. Tap one to go straight to what it is about.',
      },
      {
        tag: 'new',
        title: 'Kitchens can reply to your reviews',
        text: 'When a kitchen answers your review, you get a notification and the reply shows right under your review.',
      },
      {
        tag: 'new',
        title: 'See when a kitchen is closed until',
        text: 'If a kitchen is closed for a festival or a break, it now says "Closed until" with the date, so you know when to order again.',
      },
      {
        tag: 'better',
        title: 'Clear updates and quick pauses',
        text: 'If we ever need a short pause for maintenance, the app now tells you why and when we expect to be back. If a new version is available, we will let you know once.',
      },
      {
        tag: 'better',
        title: 'Refund and legal pages stay up to date',
        text: 'Our Terms, Privacy and Refund policies now update the moment we change them, with no app update needed.',
      },
      {
        tag: 'new',
        title: 'Download your invoice',
        text: 'Once your order is delivered, open it and tap Invoice to see a printable bill. If the kitchen is registered for GST, it is a tax invoice.',
      },
      {
        tag: 'better',
        title: 'Faster, steadier photo uploads',
        text: 'Your profile photo now uploads straight from your phone, so it works even with larger photos and slow connections.',
      },
      {
        tag: 'better',
        title: 'Clear message when a coupon runs out',
        text: 'If a coupon is used up or expires just as you place your order, we now stop and tell you, and show your updated total. Nothing is ordered or charged until you confirm again.',
      },
      {
        tag: 'new',
        title: 'Browse FreshBhoj without signing in',
        text: 'On the website you can now look through dishes, kitchens, Food Feed and Bhoj Fit before you sign in. We ask you to sign in only when you save, follow, like or order, and then take you right back to where you were.',
      },
      {
        tag: 'new',
        title: 'Refund & Cancellation Policy in the app',
        text: 'Read when you can cancel and when you get your money back under Profile, Settings.',
      },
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
