# QuickChat client

React + Vite client for the companion `chat-app-server`. This update brings an Instagram-inspired direct-message experience to the existing app.

## Run locally on Windows

Use Node.js 22.12 or newer. From this folder:

```powershell
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run dev
```

Configure `VITE_BACKEND_URL` in `.env` if the server runs somewhere other than `http://localhost:5000`. Start the server as described in `../chat-app-server/README.md`, then open `http://localhost:5173`. Create two accounts in separate browsers to try live messaging.

`npm.cmd` works in PowerShell when execution policy blocks `npm.ps1`.

## Install QuickChat as an app

The linked `public/manifest.json` defines QuickChat's name, standalone window, start URL, colors, and 192/512 pixel icons, including a maskable Android icon. An Apple touch icon and iOS home-screen metadata are included too. Vite copies these files into `dist` when building.

On Chrome or Edge, open QuickChat in a normal browser window and use the browser's install button or **Install QuickChat** menu option. On iPhone/iPad, open the site in Safari and choose **Share → Add to Home Screen**. Installation requires HTTPS, with localhost/127.0.0.1 allowed for local testing; an ordinary HTTP address on your local network does not meet that requirement. See [MDN's installation guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

To verify the production app locally:

```powershell
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4173
```

Open `http://127.0.0.1:4173`. If you also want to sign in and chat on this preview origin, include that URL in the server's `CLIENT_ORIGIN` and restart the server. Installation checks and the logged-out screen do not need API access.

Production builds register `public/sw.js`; development mode keeps Vite updates free of service-worker interference. The worker caches only a generic offline page and shows it if a page cannot be reached. Messages, API responses, shared photos, and authentication data are not cached by it. Messaging still needs a connection. Bump the worker's cache version when changing the offline page. Serve `dist` at the domain root over HTTPS with SPA fallback to `index.html`; keep `/manifest.json`, `/sw.js`, `/offline.html`, and `/icons/*` accessible as files. An HTTPS frontend also needs an HTTPS backend URL to avoid mixed-content failures.

## Test with your own accounts

The normal server uses the persistent `chat-app` MongoDB database and does not create demo accounts. Local `.env` files are configured for the client on port 5173 and server on port 5000. These files are ignored by Git.

1. Start `npm.cmd start` in `chat-app-server` and `npm.cmd run dev` in `chat-app-client`.
2. Open `http://127.0.0.1:5173` and select **Sign up**. Choose your own name, email, and password.
3. Open an incognito window or another browser and sign up with a second account. Separate windows in the same browser profile share a login; use incognito or a different browser for the second account.
4. Open **Find people**, search the second account's profile name, and choose **Connect**. In the second browser, open **Requests** and choose **Accept**. Both people now appear in each other's **Chats** tab and can send messages. Accounts, requests, connections, and conversations remain after a server restart.

The Chats tab shows only accepted connections. Existing accounts also need to request and accept a connection before accessing earlier chats. Old demo sessions are signed out automatically because the regular server uses its own secret. Photos use local server storage by default, with no Cloudinary account required.

Automated tests create synthetic users only inside separate disposable test databases; they do not populate the running app.

## Connect, accept, and remove

Use **Find people** to search a profile name and send a connection request. **Requests** separates incoming and sent requests; incoming requests can be accepted or declined, and outgoing requests can be cancelled. The received-request badge updates live across tabs. The recipient must accept a connection before the server permits chatting; sending a request alone does not enable messages.

To remove someone, open their chat, choose **Conversation details → Remove connection**, and confirm. Both screens close the chat, including an open photo viewer. Neither person can access the chat or send new messages until a new request is accepted. Saved messages remain in MongoDB and return on reconnection; disappearing messages retain their timers. Online status and typing are visible only to accepted connections.

## Password visibility and recovery

Click the eye icon in a password field to show or hide its value. The icon is available on login, signup, and the reset-password form.

Choose **Forgot password?**, enter the email used at signup, and submit. In the current local setup, select **Open reset link** to choose and confirm a new password. Links expire after 15 minutes and work once. Log in with the new password afterward; existing sessions are signed out.

To deliver links to real inboxes, configure the SMTP settings and frontend `CLIENT_URL` in the server `.env`, then restart the server. See the server README for configuration. Local reset links are disabled in production.

## Audit and first update — December 12, 2026

The original app had working account creation, login, text/image messaging, and basic presence. It needed both interaction changes and server fixes before adding more messaging features.

| Original finding | Result in this update |
| --- | --- |
| Socket handshake trusted any supplied user ID | JWT-authenticated socket connections |
| Read-mark endpoint did not check the receiver | Receiver ownership enforced |
| Login/signup/profile could return password hashes | Password excluded from queries by default and removed during serialization |
| Upload/send errors could return success | Consistent failure statuses; draft and photo retained on send failure |
| Image input referenced an undefined function | Validated image selection with a preview and remove action |
| Authentication check caused redirect flashes | Session loading and retry states |
| History could arrive after switching conversations | Threads stored by peer; updates merged by message ID |
| No live read receipts or typing | Authenticated receipt/typing events with expiry |
| One socket per user broke multi-tab presence | Per-user rooms and a set of connections |
| History was unbounded and unsorted | Ordered history, 50 messages per page, load earlier messages |
| Sidebar counted unread messages with one query per user | Aggregated unread counts and last-message previews |
| Fixed layout and invalid CSS utility names | Responsive inbox, chat, details panel, and mobile navigation |

## Available interactions

- Find people by profile name, request/accept/decline/cancel connections, and remove connected people from chat details.
- Chat only with accepted connections, filter unread chats, and see last-message previews.
- See online status and typing indicators; unread badges synchronize across tabs.
- Send text, Unicode emoji, and PNG/JPEG/WebP/GIF photos up to 10 MB.
- Larger still photos are resized to at most 2048 pixels per side and compressed when that reduces their size; transparency is preserved and GIF animation stays intact. Preview the filename and upload size, remove a photo, and see upload progress. Failed sends retain the draft and selected photo.
- Reply to a specific message, toggle one of six reactions, and double-click to react with a heart.
- Edit your text for 15 minutes after sending. Unsend your own messages for all participants.
- See sent/read status, readable timestamps, date separators, and shared photos.
- Tap a photo in the chat or Shared photos to open the full-screen viewer inside the app. Swipe or use the previous/next buttons to browse loaded photos; desktop arrow keys also work. Pinch, double-tap/double-click, or use zoom controls to enlarge a photo, then drag to pan. Close with the X or Escape to return to the same chat. The viewer closes if its photo is unsent or disappears.
- Use Enter to send and Shift + Enter for a line break.
- Edit your name, bio, and profile photo; log out from desktop or mobile.

Read status is updated for fetched messages while the window is visible and focused. Loading older messages reads that page; unread older pages remain unread until loaded.

## Disappearing messages

Open a conversation and click the timer icon beside the details button. Choose **Off**, **Once seen**, **24 hours**, or **7 days** in the details panel. Both people share the setting and see a notice whenever it changes.

- **Once seen:** after the recipient reads a message, it disappears for both people when the recipient leaves, hides, or closes the chat. If that account has the same chat open in another visible tab, it remains until the last view closes.
- **24 hours / 7 days:** the timer starts on the recipient's first read. Reopening the chat does not extend it. Unread messages remain available.
- **Off:** new messages remain in the chat. Changes apply to future messages; existing disappearing messages keep their original behavior.

Active mode has a banner and dashed composer. Each disappearing message shows its timer. Expired messages are removed from the UI, previews, shared photos, replies, and MongoDB. The server deletes the local photo file or retries Cloudinary deletion if that provider is selected. Copied/downloaded content and screenshots cannot be revoked; this browser app does not claim screenshot detection.

The Once seen flow follows [Meta's description of vanish mode](https://about.fb.com/news/2020/11/new-messaging-features-on-instagram-and-messenger/amp/). The options and precise timing above describe this app's implementation.

## Checks

The layout starts with a single-screen inbox/chat on phones. At 768 pixels it adds the navigation rail and inbox beside the conversation; at 1280 pixels details can sit alongside them. Smaller screens show details as a dialog with focus management and Escape support. Touch controls, safe-area padding, 16-pixel form inputs, and visual-viewport sizing keep the composer usable when the keyboard reduces the screen height.

Browser verification covers 320, 360, 390, 430, 768, 1024, 1280 and 1440 pixel widths, landscape, a reduced keyboard-height viewport, details navigation, and sending an optimized photo larger than the previous 2 MB limit between two isolated test accounts.

```powershell
npm.cmd run build
npm.cmd run lint
npm.cmd test
```

Client tests cover merging HTTP/socket updates, receipt preservation, late history after edits/unsends, reply scrubbing, and previews. Server integration tests and their database requirements are documented in the server README.

## Remaining scope

Group chats, voice/video calls, voice recordings, GIF search, blocking/reporting, pinned chats, themes, scheduling, push notifications, and privacy preferences remain separate work.

Profile-name search can discover registered people; only accepted connections appear in the inbox and can chat. Shared photos show messages loaded in the current thread; load earlier history to see older photos. Unsend removes content from chat responses and the interface but does not revoke an already shared image URL.

Before an internet deployment, add authentication/upload rate limiting, abuse controls, and a media retention policy. Preserve and back up local uploads, or select Cloudinary and configure its credentials. Automated tests cover local upload delivery, limits, deletion, and simulated provider failure.

Feature reference: [Meta's Instagram DM updates](https://about.fb.com/news/2024/03/instagram-dm-updates/) and [replies and reactions](https://about.fb.com/news/2020/09/new-messaging-features-for-instagram/). The app retains its QuickChat identity.
