import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "../src/db/schema";

// An empty in-memory database: no request in this file may reach the real one.
mock.module("../src/db/config", () => ({ db: drizzle(new PGlite(), { schema }) }));

const { app } = await import("../src/index");
const { auth } = await import("../src/lib/auth");

const isPublic = (path: string) =>
    path === "/api" || path.startsWith("/api/auth/") || path.startsWith("/api/password-reset/");

const routes = [...new Map(
    app.routes
        .filter((route) => route.method !== "ALL" && route.method !== "OPTIONS")
        .map((route) => [`${route.method} ${route.path}`, route]),
).values()];

const send = (method: string, path: string) =>
    app.request(path.replace(/:\w+(\{[^}]*\})?/g, "1"), {
        method,
        ...(method === "GET" ? {} : { headers: { "Content-Type": "application/json" }, body: "{}" }),
    });

describe("login required", () => {
    afterEach(() => mock.restore());

    test("every data route refuses a visitor who is not signed in", async () => {
        const locked = routes.filter((route) => !isPublic(route.path));
        expect(locked.length).toBeGreaterThan(150);

        const open: string[] = [];
        for (const { method, path } of locked) {
            const { status } = await send(method, path);
            if (status !== 401) open.push(`${method} ${path} -> ${status}`);
        }
        expect(open).toEqual([]);
    });

    test("signing in and resetting a password work without a login", async () => {
        expect((await send("GET", "/api")).status).toBe(200);
        expect((await send("GET", "/api/auth/get-session")).status).toBe(200);

        const reset = routes.filter((route) => route.path.startsWith("/api/password-reset/"));
        expect(reset.length).toBeGreaterThan(0);
        for (const { method, path } of reset) expect((await send(method, path)).status).toBe(400);
    });

    test("a signed-in user gets through", async () => {
        spyOn(auth.api, "getSession").mockResolvedValue({ user: { id: "u1", role: "manager" }, session: { id: "s1" } } as never);
        expect((await send("GET", "/api/no-such-route")).status).toBe(404);
    });
});
