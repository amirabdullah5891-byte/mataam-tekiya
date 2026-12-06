# Task: Wallet Topup System for Restaurant Al-Takiya

## Summary
Built a complete digital wallet topup (charging) system for Restaurant Al-Takiya on PostgreSQL/Neon. The system allows customers to request wallet topup via bank transfer or cash, and accountants/managers to review, approve or reject these requests with full audit logging.

## Files Created

### 1. API: Customer Topup Request (Public)
**Path**: `src/app/api/public/wallet-topup-request/route.ts`
- **POST**: Customer submits a topup request (no auth required)
  - Validates phone, method (bank_transfer/cash), amount
  - Validates `bankTxnLast4` (4 digits) for bank transfer
  - Generates sequential request number `TR-YYYYMMDD-XXX` (daily counter)
  - Creates request with `status='pending'`
  - Limits pending requests per customer to 5
  - Rate limited: 10 requests/hour per IP
- **GET**: `?phone=xxx` - Customer tracks their topup request status

### 2. API: Topup Requests Management (Accountant/Manager)
**Path**: `src/app/api/wallet/topup-requests/route.ts`
- **GET**: Lists all topup requests with filters `?status=pending&method=bank_transfer`
  - Manager/admin only - returns requests with customer data
  - Includes quick stats (total, pending, approved, rejected, totalAmount)
- **PATCH**: Approve or reject a topup request
  - `id`, `action: 'approve' | 'reject'`, `rejectionReason`
  - **On approve**: Uses `$transaction` with `SELECT ... FOR UPDATE` row locking:
    1. Locks `WalletTopupRequest` row to prevent double-review
    2. Locks `Customer` row to prevent race conditions on balance
    3. Updates customer balance
    4. Creates `WalletTransaction` with type='topup'
    5. Updates request status='approved'
    6. Logs to `AuditLog`
  - **On reject**: Updates status='rejected' with reason + audit log

### 3. API: Bank Receipt Upload
**Path**: `src/app/api/wallet/upload-receipt/route.ts`
- **POST**: Uploads bank transfer receipt image (auth required)
  - Uses FormData with `file` field
  - Validates file type (JPEG/PNG/WebP/GIF) and size (max 10MB)
  - Saves to `public/receipts/receipt-{timestamp}-{random}.{ext}`
  - Returns URL of the saved image
  - Logs upload to AuditLog

## Files Modified

### 4. Wallet Management Component (NEW)
**Path**: `src/components/restaurant/wallet-management.tsx`
Full management page with 4 tabs:
- **Tab 1: Pending Topup Requests** - Table with approve/reject buttons, receipt viewer dialog
- **Tab 2: Topup History** - All requests (pending/approved/rejected) with filter dropdown
- **Tab 3: Digital Wallets** - Customer wallets table with search, direct topup, transaction history dialog
- **Tab 4: Statistics** - 6 stat cards (active wallets, total balance, pending, today topups, refunds, review summary)

### 5. Menu Page Update
**Path**: `src/app/menu/page.tsx`
- Added topup request state variables
- Added `uploadReceipt()`, `handleReceiptFileChange()`, `submitTopupRequest()` functions
- Added "شحن المحفظة" button (visible when wallet exists)
- Added complete topup request Dialog with:
  - Method selection (bank transfer / cash)
  - Bank of Khartoum account info display
  - Amount input
  - Last 4 digits input (for bank transfer)
  - Receipt image upload (optional, for bank transfer)
  - Confirmation message

### 6. Sidebar Update
**Path**: `src/components/restaurant/app.tsx`
- Added `walletManagement` to Tab type
- Added import for WalletManagement component
- Added nav item in "الحسابات المالية" section: `{ id: 'walletManagement', label: 'إدارة المحفظة', icon: <Wallet /> }`
- Added conditional rendering for manager/admin only

### 7. Permissions Update
**Path**: `src/lib/permissions.ts`
- Added `walletManagement` to `PermissionKey` type
- Added to `ALL_PERMISSIONS` array with label "إدارة المحفظة"
- Set to `true` for manager role (admin gets all)
- Set to `false` for cashier and kitchen roles

## Database Schema (already in `prisma/schema.prisma`)
The `WalletTopupRequest` model was already defined with:
- `requestNumber` (unique, TR-YYYYMMDD-XXX format)
- `customerId`, `method` (bank_transfer/cash), `amount`
- `bankReceiptUrl`, `bankTxnLast4`, `bankAccount` (bank transfer fields)
- `status` (pending/approved/rejected), `reviewedById`, `reviewedAt`
- `rejectionReason`, `notes`
- Indexes on customerId, status, method, createdAt

## Build Verification
- `bun run db:push` succeeded - schema in sync with PostgreSQL on Neon
- `npx next build` succeeded - all 79 pages compiled, no errors
- All API endpoints registered:
  - `/api/public/wallet-topup-request` (POST, GET)
  - `/api/wallet/topup-requests` (GET, PATCH)
  - `/api/wallet/upload-receipt` (POST)
- Dev server running on port 3000, health check passed
- API smoke tests:
  - POST `/api/public/wallet-topup-request` correctly returns 404 for non-existent wallet
  - GET `/api/public/wallet-topup-request?phone=test` returns empty list
  - Protected endpoints return 401 unauthorized without session token

## Lint Status
The only remaining lint errors are pre-existing in `src/components/restaurant/install-prompt.tsx` (not related to this task). All new code passes lint cleanly.

## Notes
- All wallet operations use `SELECT ... FOR UPDATE` row locking to prevent race conditions on concurrent topups
- Bank of Khartoum account info hardcoded as `1234567890123456` (Account: مطعم التكية - أبو أمنة الشعبي)
- Receipt images stored locally in `public/receipts/` (auto-created)
- Rate limiting: 10 topup requests/hour per IP for public endpoint
- Max 5 pending topup requests per customer to prevent spam
- Max topup amount: 500,000 SDG per request
- Max wallet balance: 1,000,000 SDG
