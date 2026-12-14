import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { get, ref, serverTimestamp, set, update } from "firebase/database";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { buildBootstrapUpdates, encodeEmailKey } from "../scripts/bootstrap-mosque.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const RULES_PATH = join(__dirname, "..", "database.rules.json");
const PROJECT_ID = "signage-project-masjid2";
const MOSQUE_ID = "Masjid-royal-campaka";

function parseEmulatorHost(): { host: string; port: number } {
  const raw = process.env.FIREBASE_DATABASE_EMULATOR_HOST ?? "127.0.0.1:9000";
  const [host, portStr] = raw.split(":");
  return { host, port: Number(portStr || 9000) };
}

describe("Firebase RTDB Security Rules (Split-Root Isolation & RBAC)", () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const { host, port } = parseEmulatorHost();
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      database: {
        host,
        port,
        rules: readFileSync(RULES_PATH, "utf8"),
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearDatabase();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.database();
      const seed = buildBootstrapUpdates({
        mosqueId: MOSQUE_ID,
        mosqueName: "Masjid Royal Campaka",
        address: "Perumnas Royal Campaka Purwakarta",
        superadminEmail: "maintainer@example.com",
        superadminUid: "sa-uid-1",
        superadminDisplayName: "Ketua DKM",
        initialPin: "123456",
        latitude: -6.5569,
        longitude: 107.4421,
        elevationM: 80,
        myquranCityId: "38af86134b65d0f10fe33d30dd76442e",
        projectId: PROJECT_ID,
      });
      // Replace bootstrap admin + add treasurer, content_admin, inactive user, and bound TV device.
      await update(ref(db), {
        ...seed,
        [`members/${MOSQUE_ID}/treasurer-uid-1`]: {
          role: "treasurer",
          email: "bendahara@example.com",
          displayName: "Bendahara",
          active: true,
        },
        [`members/${MOSQUE_ID}/content-uid-1`]: {
          role: "content_admin",
          email: "dakwah.hm@example.com",
          displayName: "Seksi Dakwah",
          active: true,
        },
        [`members/${MOSQUE_ID}/inactive-uid-1`]: {
          role: "content_admin",
          email: "nonaktif@example.com",
          displayName: "Ex Pengurus",
          active: false,
        },
        "deviceBindings/tv-uid-1": MOSQUE_ID,
        [`mosqueDevices/${MOSQUE_ID}/tv-uid-1`]: {
          label: "TV Utama",
          pairedAt: 1794840000000,
          pairedBy: "sa-uid-1",
        },
      });
    });
  });

  it("blocks unauthenticated reads and writes across all nodes", async () => {
    const anonDb = testEnv.unauthenticatedContext().database();
    await assertFails(get(ref(anonDb, `mosques/${MOSQUE_ID}`)));
    await assertFails(get(ref(anonDb, `financeLedger/${MOSQUE_ID}`)));
    await assertFails(set(ref(anonDb, "pairingCodes/123456"), { uid: "x", createdAt: serverTimestamp() }));
  });

  it("isolates /financeLedger from TV device while allowing /mosques and /deviceSecrets (K-08)", async () => {
    const tvDb = testEnv.authenticatedContext("tv-uid-1", { provider_id: "anonymous" }).database();
    await assertSucceeds(get(ref(tvDb, `mosques/${MOSQUE_ID}`)));
    await assertSucceeds(get(ref(tvDb, `deviceSecrets/${MOSQUE_ID}/tvPin`)));
    await assertFails(get(ref(tvDb, `financeLedger/${MOSQUE_ID}`)));
    await assertFails(get(ref(tvDb, `financeClosings/${MOSQUE_ID}`)));
    await assertFails(get(ref(tvDb, `aiQuoteMeta/${MOSQUE_ID}`)));
    await assertFails(get(ref(tvDb, `members/${MOSQUE_ID}`)));
    await assertFails(set(ref(tvDb, `mosques/${MOSQUE_ID}/config/name`), "Hacked"));
    await assertSucceeds(get(ref(tvDb, `mosques/${MOSQUE_ID}/aiQuoteSchedule`)));
  });

  it("allows bound TV to write only its own /deviceHealth record", async () => {
    const tvDb = testEnv.authenticatedContext("tv-uid-1").database();
    await assertSucceeds(
      set(ref(tvDb, `deviceHealth/${MOSQUE_ID}/tv-uid-1`), {
        appVersion: "1.0.0",
        pssMb: 92,
        freeStorageMb: 2400,
        lastSyncAt: 1794840000000,
        ts: 1794840000000,
      }),
    );
    await assertFails(set(ref(tvDb, `deviceHealth/${MOSQUE_ID}/tv-uid-other`), { pssMb: 92 }));
  });

  it("enforces RBAC between treasurer, content_admin, inactive user, and superadmin", async () => {
    const treasurerDb = testEnv.authenticatedContext("treasurer-uid-1", { email: "bendahara@example.com", email_verified: true }).database();
    const contentDb = testEnv.authenticatedContext("content-uid-1", { email: "dakwah.hm@example.com", email_verified: true }).database();
    const inactiveDb = testEnv.authenticatedContext("inactive-uid-1", { email: "nonaktif@example.com", email_verified: true }).database();
    const saDb = testEnv.authenticatedContext("sa-uid-1", { email: "maintainer@example.com", email_verified: true }).database();

    // Treasurer can atomically write ledger + financeSummary + financeDisplay + increment syncVersion, but NOT config.name or quotes.
    await assertSucceeds(
      update(ref(treasurerDb), {
        [`financeLedger/${MOSQUE_ID}/tx_test_1`]: {
          type: "IN",
          date: "2026-11-17",
          category: "Infaq",
          title: "Infaq Subuh",
          amount: 150000,
          updatedAt: 1794900000000,
          updatedBy: "bendahara@example.com",
        },
        [`mosques/${MOSQUE_ID}/financeSummary/totalIncome`]: 3400000,
        [`mosques/${MOSQUE_ID}/config/financeDisplay/showOnTv`]: false,
        [`mosques/${MOSQUE_ID}/meta/syncVersion`]: 2,
        [`mosques/${MOSQUE_ID}/meta/lastUpdated`]: serverTimestamp(),
      }),
    );
    await assertFails(set(ref(treasurerDb, `mosques/${MOSQUE_ID}/config/name`), "Changed by Treasurer"));
    await assertFails(set(ref(treasurerDb, `mosques/${MOSQUE_ID}/quotes/q9`), { text: "Nope", order: 9, active: true }));

    // Content admin can write quotes/config sections (except financeDisplay), but cannot read/write financeLedger.
    await assertSucceeds(
      update(ref(contentDb), {
        [`mosques/${MOSQUE_ID}/quotes/q3`]: { text: "Kebersihan sebagian dari iman", source: "HR. Muslim", order: 3, active: true },
        [`mosques/${MOSQUE_ID}/config/aiQuotes/enabled`]: true,
        [`mosques/${MOSQUE_ID}/meta/syncVersion`]: 3,
      }),
    );
    await assertSucceeds(get(ref(contentDb, `aiQuoteMeta/${MOSQUE_ID}`)));
    await assertFails(get(ref(treasurerDb, `aiQuoteMeta/${MOSQUE_ID}`)));
    await assertFails(set(ref(treasurerDb, `mosques/${MOSQUE_ID}/config/aiQuotes/enabled`), false));
    await assertFails(get(ref(contentDb, `financeLedger/${MOSQUE_ID}`)));
    await assertFails(set(ref(contentDb, `mosques/${MOSQUE_ID}/config/financeDisplay/showOnTv`), false));
    await assertFails(set(ref(contentDb, `mosques/${MOSQUE_ID}/meta/syncVersion`), 1)); // syncVersion must strictly increase

    // Inactive member is blocked everywhere.
    await assertFails(get(ref(inactiveDb, `mosques/${MOSQUE_ID}`)));
    await assertFails(set(ref(inactiveDb, `mosques/${MOSQUE_ID}/quotes/q4`), { text: "Blocked", order: 4, active: true }));

    // Superadmin can write deviceSecrets and manage members.
    await assertSucceeds(set(ref(saDb, `deviceSecrets/${MOSQUE_ID}/tvPin`), "pbkdf2_sha256$100000$abc$def"));
  });

  it("supports multi-dot email invites and atomic invite claim", async () => {
    const saDb = testEnv.authenticatedContext("sa-uid-1", { email: "maintainer@example.com", email_verified: true }).database();
    const invitedEmail = "budi.santoso.dkm@example.com";
    const emailKey = encodeEmailKey(invitedEmail);

    await assertSucceeds(
      update(ref(saDb), {
        [`invites/${MOSQUE_ID}/${emailKey}`]: {
          email: invitedEmail,
          role: "treasurer",
          mosqueName: "Masjid Royal Campaka",
          invitedBy: "sa-uid-1",
          invitedAt: 1794900000000,
        },
        [`userInvites/${emailKey}/${MOSQUE_ID}`]: {
          role: "treasurer",
          mosqueName: "Masjid Royal Campaka",
          invitedAt: 1794900000000,
        },
      }),
    );

    // Unverified email cannot claim invite.
    const unverifiedUserDb = testEnv.authenticatedContext("new-uid-1", {
      email: invitedEmail,
      email_verified: false,
    }).database();
    await assertFails(get(ref(unverifiedUserDb, `userInvites/${emailKey}`)));

    // Verified email user can read invite, claim membership atomically, and clean up invite.
    const verifiedUserDb = testEnv.authenticatedContext("new-uid-1", {
      email: invitedEmail,
      email_verified: true,
    }).database();
    await assertSucceeds(get(ref(verifiedUserDb, `userInvites/${emailKey}`)));
    await assertSucceeds(
      update(ref(verifiedUserDb), {
        [`members/${MOSQUE_ID}/new-uid-1`]: {
          role: "treasurer",
          email: invitedEmail,
          displayName: "Budi Santoso",
          active: true,
          addedBy: "invite",
          addedAt: 1794900001000,
        },
        [`userMemberships/new-uid-1/${MOSQUE_ID}`]: { joinedAt: 1794900001000 },
        [`invites/${MOSQUE_ID}/${emailKey}`]: null,
        [`userInvites/${emailKey}/${MOSQUE_ID}`]: null,
      }),
    );

    // Privilege escalation (claiming superadmin instead of invited treasurer) must fail.
    await assertFails(
      set(ref(verifiedUserDb, `members/${MOSQUE_ID}/new-uid-2`), {
        role: "superadmin",
        email: invitedEmail,
        active: true,
      }),
    );
  });

  it("allows anonymous TV pairing code lifecycle and superadmin binding", async () => {
    const tvDb = testEnv.authenticatedContext("new-tv-uid", { provider_id: "anonymous" }).database();
    const saDb = testEnv.authenticatedContext("sa-uid-1", { email: "maintainer@example.com", email_verified: true }).database();

    await assertSucceeds(
      set(ref(tvDb, "pairingCodes/849201"), {
        uid: "new-tv-uid",
        createdAt: serverTimestamp(),
      }),
    );

    // Superadmin binds the new TV and deletes the pairing code atomically.
    await assertSucceeds(
      update(ref(saDb), {
        "deviceBindings/new-tv-uid": MOSQUE_ID,
        [`mosqueDevices/${MOSQUE_ID}/new-tv-uid`]: {
          label: "TV Ruang Utama",
          pairedAt: 1794900002000,
          pairedBy: "sa-uid-1",
        },
        "pairingCodes/849201": null,
      }),
    );

    await assertSucceeds(get(ref(tvDb, `mosques/${MOSQUE_ID}`)));
    await assertFails(get(ref(tvDb, `financeLedger/${MOSQUE_ID}`)));
  });

  it("allows public read on /publicSites while enforcing strict RBAC writes and preserving private isolation", async () => {
    const anonDb = testEnv.unauthenticatedContext().database();
    const saDb = testEnv.authenticatedContext("sa-uid-1", { email: "maintainer@example.com", email_verified: true }).database();
    const treasurerDb = testEnv.authenticatedContext("treasurer-uid-1", { email: "bendahara@example.com", email_verified: true }).database();
    const contentDb = testEnv.authenticatedContext("content-uid-1", { email: "dakwah.hm@example.com", email_verified: true }).database();

    // Superadmin can write across all publicSites sub-nodes.
    await assertSucceeds(
      update(ref(saDb), {
        [`publicSites/${MOSQUE_ID}/profile`]: { name: "Masjid Jami Royal Campaka" },
        [`publicSites/${MOSQUE_ID}/fridayOfficers`]: { date: "2026-12-04", imamKhatib: "Ust. Fauzi", muadzin: "Sdr. Luthfi" },
        [`publicSites/${MOSQUE_ID}/cms/contact`]: { whatsappNumber: "6281234567890" },
        [`publicSites/${MOSQUE_ID}/financePublic`]: { enabled: true, generalCashBalance: 1000000 },
        [`publicSites/${MOSQUE_ID}/cmsFinance/accountsAndQris`]: { treasurerName: "Bendahara" },
        [`publicSites/${MOSQUE_ID}/cmsAssets`]: { items: [], updatedAt: 1794900000000 },
        [`publicSites/${MOSQUE_ID}/updatedAt`]: 1794900000000,
      }),
    );

    // Unauthenticated client can read /publicSites, cannot write /publicSites, and still cannot read private nodes.
    await assertSucceeds(get(ref(anonDb, `publicSites/${MOSQUE_ID}`)));
    await assertFails(set(ref(anonDb, `publicSites/${MOSQUE_ID}/profile/name`), "Hacked"));
    await assertFails(set(ref(anonDb, `publicSites/${MOSQUE_ID}/financePublic/enabled`), false));
    await assertFails(get(ref(anonDb, `mosques/${MOSQUE_ID}`)));
    await assertFails(get(ref(anonDb, `financeLedger/${MOSQUE_ID}`)));

    // Treasurer can write financePublic, cmsFinance, cmsAssets, updatedAt; blocked from profile/fridayOfficers/cms.
    await assertSucceeds(set(ref(treasurerDb, `publicSites/${MOSQUE_ID}/financePublic/generalCashBalance`), 2500000));
    await assertSucceeds(set(ref(treasurerDb, `publicSites/${MOSQUE_ID}/cmsFinance/accountsAndQris/treasurerName`), "H. Hendra"));
    await assertSucceeds(set(ref(treasurerDb, `publicSites/${MOSQUE_ID}/cmsAssets/updatedAt`), 1794900001000));
    await assertSucceeds(set(ref(treasurerDb, `publicSites/${MOSQUE_ID}/updatedAt`), 1794900001000));
    await assertFails(set(ref(treasurerDb, `publicSites/${MOSQUE_ID}/profile/name`), "Nope"));
    await assertFails(set(ref(treasurerDb, `publicSites/${MOSQUE_ID}/fridayOfficers/imamKhatib`), "Nope"));
    await assertFails(set(ref(treasurerDb, `publicSites/${MOSQUE_ID}/cms/contact/email`), "nope@example.com"));

    // Content admin can write profile, fridayOfficers, cms, cmsAssets, updatedAt; blocked from financePublic/cmsFinance.
    await assertSucceeds(set(ref(contentDb, `publicSites/${MOSQUE_ID}/profile/name`), "Masjid Jami Royal Campaka"));
    await assertSucceeds(set(ref(contentDb, `publicSites/${MOSQUE_ID}/fridayOfficers/imamKhatib`), "Ust. Rahmat"));
    await assertSucceeds(set(ref(contentDb, `publicSites/${MOSQUE_ID}/cms/contact/whatsappNumber`), "628111222333"));
    await assertSucceeds(set(ref(contentDb, `publicSites/${MOSQUE_ID}/cmsAssets/updatedAt`), 1794900002000));
    await assertFails(set(ref(contentDb, `publicSites/${MOSQUE_ID}/financePublic/generalCashBalance`), 999));
    await assertFails(set(ref(contentDb, `publicSites/${MOSQUE_ID}/cmsFinance/accountsAndQris/treasurerName`), "Nope"));
  });

  it("enforces Split-Root isolation and payload validation on /assetsInventory (SIMANSET+)", async () => {
    const anonDb = testEnv.unauthenticatedContext().database();
    const tvDb = testEnv.authenticatedContext("tv-uid-1", { provider_id: "anonymous" }).database();
    const inactiveDb = testEnv.authenticatedContext("inactive-uid-1", { email: "nonaktif@example.com", email_verified: true }).database();
    const saDb = testEnv.authenticatedContext("sa-uid-1", { email: "maintainer@example.com", email_verified: true }).database();
    const treasurerDb = testEnv.authenticatedContext("treasurer-uid-1", { email: "bendahara@example.com", email_verified: true }).database();
    const contentDb = testEnv.authenticatedContext("content-uid-1", { email: "dakwah.hm@example.com", email_verified: true }).database();

    const validItem = {
      id: "ast-1",
      sequenceNumber: 1,
      assetNumber: "00110250",
      groupCode: "10",
      subGroup: "AIR CONDITIONER (AC)",
      name: "AC DAIKIN 1 PK STANDART",
      quantity: 2,
      unit: "Unit",
      acquisitionYear: 2025,
      acquisitionPricePerUnit: 5350000,
      procurementSource: "KAS",
      condition: "BAIK",
      conditionPercent: 90,
      statusCategory: "INVENTORY",
      location: "Ruang Utama Masjid",
      stickerVerified: false,
      createdAt: 1794900000000,
      createdBy: "maintainer@example.com",
      updatedAt: 1794900000000,
      updatedBy: "maintainer@example.com",
    };

    // Superadmin, treasurer, and content_admin can read/write valid SIMANSET+ records.
    await assertSucceeds(set(ref(saDb, `assetsInventory/${MOSQUE_ID}/meta/nextSequence`), 2));
    await assertSucceeds(set(ref(treasurerDb, `assetsInventory/${MOSQUE_ID}/items/ast-1`), validItem));
    await assertSucceeds(
      set(ref(contentDb, `assetsInventory/${MOSQUE_ID}/actions3p/act-1`), {
        id: "act-1",
        assetId: "ast-1",
        assetNumber: "00110250",
        assetName: "AC DAIKIN 1 PK STANDART",
        actionType: "PERAWATAN",
        date: "2026-12-01",
        description: "Cuci evaporator rutin",
        conditionBefore: "PERLU_PERAWATAN",
        conditionAfter: "BAIK",
        recordedAt: 1794900000000,
        recordedBy: "dakwah.hm@example.com",
      }),
    );
    await assertSucceeds(get(ref(treasurerDb, `assetsInventory/${MOSQUE_ID}`)));
    await assertSucceeds(get(ref(contentDb, `assetsInventory/${MOSQUE_ID}`)));

    // Anon, TV device, and inactive member are blocked from reading and writing /assetsInventory.
    await assertFails(get(ref(anonDb, `assetsInventory/${MOSQUE_ID}`)));
    await assertFails(get(ref(tvDb, `assetsInventory/${MOSQUE_ID}`)));
    await assertFails(get(ref(inactiveDb, `assetsInventory/${MOSQUE_ID}`)));
    await assertFails(set(ref(tvDb, `assetsInventory/${MOSQUE_ID}/items/ast-tv`), validItem));
    await assertFails(set(ref(inactiveDb, `assetsInventory/${MOSQUE_ID}/items/ast-in`), validItem));

    // Invalid payloads are rejected by .validate rules.
    await assertFails(set(ref(saDb, `assetsInventory/${MOSQUE_ID}/meta/nextSequence`), 0));
    await assertFails(
      set(ref(saDb, `assetsInventory/${MOSQUE_ID}/items/bad-num`), {
        ...validItem,
        assetNumber: "1234",
      }),
    );
    await assertFails(
      set(ref(saDb, `assetsInventory/${MOSQUE_ID}/items/bad-grp`), {
        ...validItem,
        groupCode: "99",
      }),
    );
    await assertFails(
      set(ref(saDb, `assetsInventory/${MOSQUE_ID}/items/bad-qty`), {
        ...validItem,
        quantity: -1,
      }),
    );
    await assertFails(
      set(ref(saDb, `assetsInventory/${MOSQUE_ID}/actions3p/bad-act`), {
        id: "bad-act",
        assetId: "ast-1",
        actionType: "HACK",
        date: "2026-12-01",
      }),
    );
  });

  it("enforces granular checkbox permissions and anti-escalation on invite claim", async () => {
    const saDb = testEnv.authenticatedContext("sa-uid-1", { email: "maintainer@example.com", email_verified: true }).database();

    // Seed custom member with ONLY aset=true and another with ONLY web_public=true.
    await assertSucceeds(
      update(ref(saDb), {
        [`members/${MOSQUE_ID}/aset-only-uid`]: {
          role: "custom",
          permissions: {
            signage: false,
            kas: false,
            web_public: false,
            aset: true,
            administrasi: false,
          },
          email: "asetonly@example.com",
          displayName: "Petugas Aset",
          active: true,
        },
        [`members/${MOSQUE_ID}/web-only-uid`]: {
          role: "custom",
          permissions: {
            signage: false,
            kas: false,
            web_public: true,
            aset: false,
            administrasi: false,
          },
          email: "webonly@example.com",
          displayName: "Petugas Web",
          active: true,
        },
      }),
    );

    const asetOnlyDb = testEnv.authenticatedContext("aset-only-uid", { email: "asetonly@example.com", email_verified: true }).database();
    const webOnlyDb = testEnv.authenticatedContext("web-only-uid", { email: "webonly@example.com", email_verified: true }).database();

    // aset-only can access assetsInventory and publicSites/cmsAssets, but is blocked everywhere else.
    await assertSucceeds(get(ref(asetOnlyDb, `assetsInventory/${MOSQUE_ID}`)));
    await assertSucceeds(set(ref(asetOnlyDb, `publicSites/${MOSQUE_ID}/cmsAssets/updatedAt`), 1794900003000));
    await assertFails(get(ref(asetOnlyDb, `financeLedger/${MOSQUE_ID}`)));
    await assertFails(set(ref(asetOnlyDb, `mosques/${MOSQUE_ID}/quotes/q5`), { text: "Nope", order: 5, active: true }));
    await assertFails(set(ref(asetOnlyDb, `publicSites/${MOSQUE_ID}/cms/contact/email`), "nope@example.com"));
    await assertFails(set(ref(asetOnlyDb, `members/${MOSQUE_ID}/other-uid`), { role: "custom", email: "x@y.com", active: true }));

    // web-only can write publicSites/cms, but is blocked from signage quotes and assetsInventory.
    await assertSucceeds(set(ref(webOnlyDb, `publicSites/${MOSQUE_ID}/cms/contact/whatsappNumber`), "628999888777"));
    await assertFails(set(ref(webOnlyDb, `mosques/${MOSQUE_ID}/quotes/q6`), { text: "Nope", order: 6, active: true }));
    await assertFails(get(ref(webOnlyDb, `assetsInventory/${MOSQUE_ID}`)));

    // Granular invite claim: succeeds with exact permissions, fails if escalating any checkbox.
    const invitedEmail = "kas.saja@example.com";
    const emailKey = encodeEmailKey(invitedEmail);
    const invitedPerms = {
      signage: false,
      kas: true,
      web_public: false,
      aset: false,
      administrasi: false,
    };

    await assertSucceeds(
      update(ref(saDb), {
        [`invites/${MOSQUE_ID}/${emailKey}`]: {
          email: invitedEmail,
          role: "custom",
          permissions: invitedPerms,
          mosqueName: "Masjid Royal Campaka",
          invitedBy: "sa-uid-1",
          invitedAt: 1794900000000,
        },
        [`userInvites/${emailKey}/${MOSQUE_ID}`]: {
          role: "custom",
          permissions: invitedPerms,
          mosqueName: "Masjid Royal Campaka",
          invitedAt: 1794900000000,
        },
      }),
    );

    const claimDb = testEnv.authenticatedContext("kas-only-uid", { email: invitedEmail, email_verified: true }).database();
    // Escalating administrasi=true must fail!
    await assertFails(
      set(ref(claimDb, `members/${MOSQUE_ID}/kas-only-uid`), {
        role: "custom",
        permissions: { ...invitedPerms, administrasi: true },
        email: invitedEmail,
        active: true,
      }),
    );
    // Exact permissions claim succeeds.
    await assertSucceeds(
      update(ref(claimDb), {
        [`members/${MOSQUE_ID}/kas-only-uid`]: {
          role: "custom",
          permissions: invitedPerms,
          email: invitedEmail,
          displayName: "Kas Saja",
          active: true,
          addedBy: "invite",
          addedAt: 1794900005000,
        },
        [`userMemberships/kas-only-uid/${MOSQUE_ID}`]: { joinedAt: 1794900005000 },
        [`invites/${MOSQUE_ID}/${emailKey}`]: null,
        [`userInvites/${emailKey}/${MOSQUE_ID}`]: null,
      }),
    );
  });
});
