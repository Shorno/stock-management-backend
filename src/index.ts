import "./instrument";
import * as Sentry from '@sentry/bun';
import { Hono } from 'hono'
import { cors } from "hono/cors"
import { auth } from "./lib/auth";
import { requireAuth } from "./lib/auth-middleware";
import productRoutes from "./modules/products/routes";
import categoryRoutes from "./modules/category/routes";
import brandRoutes from "./modules/brand/routes";
import dsrRoutes from "./modules/dsr/routes";
import routeRoutes from "./modules/route/routes";
import wholesaleRoutes from "./modules/wholesale/routes";
import { variantBatchRoutes, stockBatchRoutes } from "./modules/stock-batch";
import { analyticsRoutes } from "./modules/analytics";
import { dsrTargetRoutes } from "./modules/dsr-target";
import { auditLogRoutes } from "./modules/audit-log";
import { variantRoutes, variantStandaloneRoutes } from "./modules/variant";
import reportsRoutes from "./modules/reports/routes";
import { customerRoutes } from "./modules/customer";
import damageReturnsRoutes from "./modules/damage-returns/routes";
import { unitRoutes } from "./modules/unit";
import { supplierRoutes } from "./modules/supplier";
import { dueCollectionRoutes } from "./modules/due-collection";
import { stockAdjustmentRoutes } from "./modules/stock-adjustments";
import { settingsRoutes } from "./modules/settings";
import { billsRoutes } from "./modules/bills";
import { billTypeRoutes } from "./modules/bill-types";
import { cloudinaryRoutes } from "./modules/cloudinary";
import { dsrLoanRoutes } from "./modules/dsr-loan";
import srRoutes from "./modules/sr/routes";
import { cashWithdrawalRoutes } from "./modules/cash-withdrawal";
import { cashLedgerRoutes } from "./modules/cash-ledger";
import { investmentRoutes } from "./modules/investment";
import { plAdjustmentRoutes } from "./modules/pl-adjustments";
import damageClaimsRoutes from "./modules/damage-claims/routes";
import { srCommissionRoutes } from "./modules/sr-commission";
import { openingBalanceRoutes } from "./modules/opening-balance";
import { netAssetLedgerRoutes } from "./modules/net-asset-ledger";
import { smsRoutes } from "./modules/sms";
import { accountRoutes, passwordResetRoutes } from "./modules/account";

const app = new Hono<{
    Variables: {
        user: typeof auth.$Infer.Session.user | null;
        session: typeof auth.$Infer.Session.session | null
    }
}>().basePath("/api")

const CLIENT_ORIGIN = process.env.CLIENT_URL || "https://mstamimenterprise.shop";
console.log("CORS Origin configured:", CLIENT_ORIGIN);

app.use(
    "*",
    cors({
        origin: CLIENT_ORIGIN,
        allowHeaders: ["Content-Type", "Authorization"],
        allowMethods: ["POST", "GET", "PUT", "PATCH", "DELETE", "OPTIONS"],
        exposeHeaders: ["Content-Length"],
        maxAge: 600,
        credentials: true,
    }),
);

app.use("*", async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) {
        c.set("user", null);
        c.set("session", null);
        await next();
        return;
    }
    c.set("user", session.user);
    c.set("session", session.session);
    await next();
});

app.onError((err, c) => {
    Sentry.captureException(err);
    return c.json({ error: "Internal Server Error" }, 500);
});

app.get('/', (c) => {
    return c.text('Hello Hono!')
})

// Explicit CORS for auth routes - must be before the auth handler
app.use(
    "/auth/*",
    cors({
        origin: CLIENT_ORIGIN,
        allowHeaders: ["Content-Type", "Authorization"],
        allowMethods: ["POST", "GET", "OPTIONS"],
        exposeHeaders: ["Content-Length"],
        maxAge: 600,
        credentials: true,
    }),
);

app.on(["POST", "GET", "OPTIONS"], "/auth/*", (ctx) => {
    return auth.handler(ctx.req.raw);
});

app.route("/password-reset", passwordResetRoutes);

// Every route below needs a signed-in user. Only signing in, resetting a password
// and the plain "/" above work without one.
app.use("*", requireAuth());

app.route("/products", productRoutes);
app.route("/products/:productId/variants", variantRoutes);
app.route("/variants", variantStandaloneRoutes);
app.route("/variants/:variantId/batches", variantBatchRoutes);
app.route("/stock-batches", stockBatchRoutes);
app.route("/categories", categoryRoutes);
app.route("/brands", brandRoutes);
app.route("/dsrs", dsrRoutes);
app.route("/routes", routeRoutes);
app.route("/wholesale-orders", wholesaleRoutes);
app.route("/analytics", analyticsRoutes);
app.route("/dsr-targets", dsrTargetRoutes);
app.route("/audit-logs", auditLogRoutes);
app.route("/reports", reportsRoutes);
app.route("/customers", customerRoutes);
app.route("/damage-returns", damageReturnsRoutes);
app.route("/units", unitRoutes);
app.route("/suppliers", supplierRoutes);
app.route("/due-collection", dueCollectionRoutes);
app.route("/stock-adjustments", stockAdjustmentRoutes);
app.route("/settings", settingsRoutes);
app.route("/bills", billsRoutes);
app.route("/bill-types", billTypeRoutes);
app.route("/cloudinary", cloudinaryRoutes);
app.route("/dsr-loans", dsrLoanRoutes);
app.route("/srs", srRoutes);
app.route("/cash-withdrawals", cashWithdrawalRoutes);
app.route("/cash-ledger", cashLedgerRoutes);
app.route("/investments", investmentRoutes);
app.route("/pl-adjustments", plAdjustmentRoutes);
app.route("/damage-claims", damageClaimsRoutes);
app.route("/sr-commissions", srCommissionRoutes);
app.route("/opening-balances", openingBalanceRoutes);
app.route("/net-asset-ledger", netAssetLedgerRoutes);
app.route("/sms", smsRoutes);
app.route("/account", accountRoutes);


const port = Number(process.env.PORT) || 3000;

// Start automatic daily inventory snapshot scheduler
import { scheduleSnapshotCron } from "./jobs/inventory-snapshot";
scheduleSnapshotCron();

export { app };

export default {
    port,
    fetch: app.fetch,
}
