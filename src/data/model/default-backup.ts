import {
  BACKUP_COLLECTION_KEYS,
  BACKUP_VERSION,
  DEFAULT_CATEGORIES_REVISION,
  createDefaultNotificationPreferences,
  LOCAL_SCHEMA_VERSION,
  type BackupCollectionKey,
  type BackupDocument,
} from "./backup-document";
import { normalizeCategoryRecord } from "./category-record";
import type { JsonObject } from "./json";

const now = "2026-09-06T00:00:00.000Z";

export function createDefaultBackup(): BackupDocument {
  const emptyCollections = BACKUP_COLLECTION_KEYS.reduce(
    (collections, key) => {
      collections[key] = [];
      return collections;
    },
    {} as Record<BackupCollectionKey, JsonObject[]>,
  );

  return {
    ...emptyCollections,
    backupVersion: BACKUP_VERSION,
    // Daily public rate tables are cached in the canonical document on demand.
    exchangeRates: [],
    // Schedules are created explicitly; no automatic payments are seeded.
    recurrings: [],
    _local: {
      schemaVersion: LOCAL_SCHEMA_VERSION,
      defaultCategoriesRevision: DEFAULT_CATEGORIES_REVISION,
      exportedAt: null,
      selectedProfileId: null,
      appLanguage: "en",
      themeMode: "system",
      accentColor: "violet",
      attachments: [],
      cloudProvider: null,
      onboardingCompletedAt: null,
      dataMode: "fresh",
      mainCurrency: "USD",
      dateFormat: "DD/MM/YYYY",
      monthStartDay: 1,
      weekStartDay: 0,
      amountsHidden: false,
      aiExitWarningDismissed: false,
      aiFirstChatAt: null,
      aiModelKey: "E2B",
      notifications: createDefaultNotificationPreferences(),
    },
    categories: [
      {
        id: 1,
        uuid: "category-groceries",
        name: "Groceries",
        type: 0,
        icon: "material:shopping_cart",
        iconPath:
          "M236-102.21q-21-21.21-21-51T236.21-204q21.21-21 51-21T338-203.79q21 21.21 21 51T337.79-102q-21.21 21-51 21T236-102.21Zm400 0q-21-21.21-21-51T636.21-204q21.21-21 51-21T738-203.79q21 21.21 21 51T737.79-102q-21.21 21-51 21T636-102.21ZM205-801h589.07q22.97 0 34.95 21 11.98 21-.02 42L694-495q-11 19-28.56 30.5T627-453H324l-56 104h461q12.75 0 21.38 8.68 8.62 8.67 8.62 21.5 0 12.82-8.62 21.32-8.63 8.5-21.38 8.5H277q-42 0-60.5-28t.5-63l64-118-152-322H81q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32Q68.25-880 81-880h68q9 0 16.2 4.43 7.2 4.44 10.8 12.57l29 62Z",
        color: "#a1887f",
      },
      {
        id: 2,
        uuid: "category-bills",
        name: "Bills",
        type: 0,
        icon: "material:description",
        iconPath:
          "M349-250h262q13 0 21.5-8.5T641-280q0-13-8.5-21.5T611-310H349q-13 0-21.5 8.5T319-280q0 13 8.5 21.5T349-250Zm0-170h262q13 0 21.5-8.5T641-450q0-13-8.5-21.5T611-480H349q-13 0-21.5 8.5T319-450q0 13 8.5 21.5T349-420ZM220-80q-24 0-42-18t-18-42v-680q0-24 18-42t42-18h336q12 0 23.5 5t19.5 13l183 183q8 8 13 19.5t5 23.5v496q0 24-18 42t-42 18H220Zm331-584q0 13 8.5 21.5T581-634h159L551-820v156Z",
        color: "#42a5f5",
      },
      {
        id: 3,
        uuid: "category-rent",
        name: "Rent",
        type: 0,
        icon: "home",
        iconPath: null,
        color: "#9575cd",
      },
      {
        id: 4,
        uuid: "category-travel",
        name: "Travel",
        type: 0,
        icon: "material:flight",
        iconPath:
          "M409-421 137-311q-20 8-38.5-4T80-350v-18q0-11 5-19.5T98-402l311-219v-188q0-29 21-50t50-21q29 0 50 21t21 50v188l311 219q8 6 13 14.5t5 19.5v18q0 23-18.5 35t-38.5 4L551-421v172l109 76q7 5 11 12.5t4 15.5v19q0 17-13.5 27.5T631-93l-151-46-151 46q-17 5-30.5-5.5T285-126v-19q0-8 4-15.5t11-12.5l109-76v-172Z",
        color: "#26a69a",
      },
      {
        id: 5,
        uuid: "category-food",
        name: "Food",
        type: 0,
        icon: "material:restaurant",
        iconPath:
          "M285-600v-250q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v250h65v-250q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v249.73q0 58.27-36.5 99.77Q397-459 345-448v338q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Q285-97.25 285-110v-338q-52-11-88.5-52.5T160-600.27V-850q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v250h65Zm415 200h-85q-12.75 0-21.37-8.63Q585-417.25 585-430v-275q0-69 42.5-122t98.5-53q14 0 24 10.13T760-846v736q0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63Q700-97.25 700-110v-290Z",
        color: "#ef5350",
      },
      {
        id: 6,
        uuid: "category-car",
        name: "Car",
        type: 0,
        icon: "car",
        iconPath: null,
        color: "#66bb6a",
      },
      {
        id: 7,
        uuid: "category-shopping",
        name: "Shopping",
        type: 0,
        icon: "material:shopping_bag",
        iconPath:
          "M220-80q-24 0-42-18t-18-42v-520q0-24 18-42t42-18h110v-10q0-63 43.5-106.5T480-880q63 0 106.5 43.5T630-730v10h110q24 0 42 18t18 42v520q0 24-18 42t-42 18H220Zm170-640h180v-10q0-38-26-64t-64-26q-38 0-64 26t-26 64v10Zm231.5 171.5Q630-557 630-570v-90h-60v90q0 13 8.5 21.5T600-540q13 0 21.5-8.5Zm-240 0Q390-557 390-570v-90h-60v90q0 13 8.5 21.5T360-540q13 0 21.5-8.5Z",
        color: "#29b6f6",
      },
      {
        id: 8,
        uuid: "category-entertainment",
        name: "Entertainment",
        type: 0,
        icon: "material:sports_esports",
        iconPath:
          "M147-200q-38 0-59.5-25.5T72-296l48-335q8-53 49.5-91t94.5-38h433q53 0 94.5 38t49.5 91l47 335q6 45-15.5 70.5T813-200q-23 0-39-7.5T747-226L643-330H317L213-226q-11 11-27 18.5t-39 7.5Zm581-252q12-12 12-28t-12-28q-12-12-28-12t-28 12q-12 12-12 28t12 28q12 12 28 12t28-12Zm-85-130q12-12 12-28t-12-28q-12-12-28-12t-28 12q-12 12-12 28t12 28q12 12 28 12t28-12Zm-343 62v50q0 11 7 18t18 7q11 0 18-7t7-18v-50h50q11 0 18-7t7-18q0-11-7-18t-18-7h-50v-50q0-11-7-18t-18-7q-11 0-18 7t-7 18v50h-50q-11 0-18 7t-7 18q0 11 7 18t18 7h50Z",
        color: "#7e57c2",
      },
      {
        id: 9,
        uuid: "category-health",
        name: "Health",
        type: 0,
        icon: "material:health_and_safety",
        iconPath:
          "M440-460v77q0 9 7 16t16 7h35q9 0 15.5-7t6.5-16v-77h78q9 0 15.5-7t6.5-16v-35q0-9-6.5-15.5T598-540h-78v-78q0-9-6.5-15.5T498-640h-35q-9 0-16 6.5t-7 15.5v78h-77q-9 0-16 6.5t-7 15.5v35q0 9 7 16t16 7h77Zm30.5 375q-4.5-1-9.5-3-139-47-220-168.5T160-523v-196q0-19 11-34.5t28-22.5l260-97q11-4 21-4t21 4l260 97q17 7 28 22.5t11 34.5v196q0 145-81 266.5T499-88q-5 2-9.5 3t-9.5 1q-5 0-9.5-1Z",
        color: "#26c6da",
      },
      {
        id: 10,
        uuid: "category-education",
        name: "Education",
        type: 0,
        icon: "material:school",
        iconPath:
          "M860-313v-252L508-375q-14 8-29 7.5t-29-8.5L88-574q-8-5-11.5-11.5T73-600q0-8 3.5-14.5T88-626l362-198q7-4 14-6t15-2q8 0 15 2t14 6l396 215q8 4 12 11.5t4 15.5v269q0 13-8.5 21.5T890-283q-13 0-21.5-8.5T860-313ZM450-136 220-262q-14-8-22.5-22t-8.5-31v-174l261 143q14 8 29 8t29-8l261-143v174q0 17-8.5 31T738-262L508-136q-7 4-14 6t-15 2q-8 0-15-2t-14-6Z",
        color: "#ffca28",
      },
      {
        id: 11,
        uuid: "category-utilities",
        name: "Utilities",
        type: 0,
        icon: "material:lightbulb",
        iconPath:
          "M422.5-103.5Q399-127 399-161h162q0 34-23.5 57.5T480-80q-34 0-57.5-23.5ZM348-223q-13 0-21.5-8.5T318-253q0-13 8.5-21.5T348-283h264q13 0 21.5 8.5T642-253q0 13-8.5 21.5T612-223H348Zm-25-121q-66-43-104.5-107.5T180-597q0-122 89-211t211-89q122 0 211 89t89 211q0 81-38 145.5T637-344H323Z",
        color: "#ffa726",
      },
      {
        id: 12,
        uuid: "category-housing",
        name: "Housing",
        type: 0,
        icon: "material:apartment",
        iconPath:
          "M180-120q-24.75 0-42.37-17.63Q120-155.25 120-180v-435q0-24.75 17.63-42.38Q155.25-675 180-675h105v-105q0-24.75 17.63-42.38Q320.25-840 345-840h270q24.75 0 42.38 17.62Q675-804.75 675-780v270h105q24.75 0 42.38 17.62Q840-474.75 840-450v270q0 24.75-17.62 42.37Q804.75-120 780-120H533v-165H427v165H180Zm0-60h105v-105H180v105Zm0-165h105v-105H180v105Zm0-165h105v-105H180v105Zm165 165h105v-105H345v105Zm0-165h105v-105H345v105Zm0-165h105v-105H345v105Zm165 330h105v-105H510v105Zm0-165h105v-105H510v105Zm0-165h105v-105H510v105Zm165 495h105v-105H675v105Zm0-165h105v-105H675v105Z",
        color: "#ec407a",
      },
      {
        id: 13,
        uuid: "category-others",
        name: "Others",
        type: 0,
        icon: "material:info",
        iconPath:
          "M504.5-288.63q8.5-8.62 8.5-21.37v-180q0-12.75-8.68-21.38-8.67-8.62-21.5-8.62-12.82 0-21.32 8.62-8.5 8.63-8.5 21.38v180q0 12.75 8.68 21.37 8.67 8.63 21.5 8.63 12.82 0 21.32-8.63Zm-1-314.57q9.5-9.2 9.5-22.8 0-14.45-9.48-24.22-9.48-9.78-23.5-9.78t-23.52 9.78Q447-640.45 447-626q0 13.6 9.48 22.8 9.48 9.2 23.5 9.2t23.52-9.2ZM480.27-80q-82.74 0-155.5-31.5Q252-143 197.5-197.5t-86-127.34Q80-397.68 80-480.5t31.5-155.66Q143-709 197.5-763t127.34-85.5Q397.68-880 480.5-880t155.66 31.5Q709-817 763-763t85.5 127Q880-563 880-480.27q0 82.74-31.5 155.5Q817-252 763-197.68q-54 54.31-127 86Q563-80 480.27-80Z",
        color: "#9e9e9e",
      },
      {
        id: 14,
        uuid: "category-business",
        name: "Business",
        type: 1,
        icon: "material:business_center",
        iconPath:
          "M451-371v-60h60v60h-60Zm-71-349h200v-100H380v100ZM140-120q-24 0-42-18t-18-42v-191h311v30q0 12.75 8.64 21.37 8.64 8.63 21.41 8.63h120.18q12.77 0 21.27-8.63 8.5-8.62 8.5-21.37v-30h309v191q0 24-18 42t-42 18H140ZM80-431v-229q0-24 18-42t42-18h180v-100q0-24 18-42t42-18h200q24 0 42 18t18 42v100h180q24 0 42 18t18 42v229H571v-30q0-12.75-8.64-21.38-8.64-8.62-21.41-8.62H420.77q-12.77 0-21.27 8.62-8.5 8.63-8.5 21.38v30H80Z",
        color: "#43a047",
      },
      {
        id: 15,
        uuid: "category-investments",
        name: "Investments",
        type: 1,
        icon: "material:trending_up",
        iconPath:
          "M102-252q-9-9-9-21.5t9-21.5l228-227q16.93-17 41.97-17Q397-539 414-522l125 125 241-241h-97q-12.75 0-21.37-8.68-8.63-8.67-8.63-21.5 0-12.82 8.63-21.32 8.62-8.5 21.37-8.5h167q12.75 0 21.38 8.62Q880-680.75 880-668v167q0 12-8.27 21t-20.5 9Q839-471 830-480t-9-21v-93L580-354q-16.93 17-41.97 17Q513-337 496-354L371-478 145-252q-9 9-21.5 9t-21.5-9Z",
        color: "#5c6bc0",
      },
      {
        id: 16,
        uuid: "category-savings",
        name: "Savings",
        type: 1,
        icon: "material:savings",
        iconPath:
          "M230-120q-21 0-39.49-13.96Q172.02-147.93 166-168q-25-86-41.54-148.46-16.54-62.46-26.37-109.68-9.82-47.22-13.95-83.79Q80-546.49 80-580q0-92 64-156t156-64h200q27-36 68.5-58t91.5-22q25 0 42.5 17.5T720-820q0 6-1.5 12t-3.5 11q-4 11-7.5 22t-5.5 24l91 91h57q12.75 0 21.38 8.62Q880-642.75 880-630v227q0 10.24-5.5 18.12Q869-377 859-374l-91.93 30.3L713-163q-6.03 19.61-21.84 31.31Q675.34-120 655-120H540q-24.75 0-42.37-17.63Q480-155.25 480-180v-20h-80v20q0 24.75-17.62 42.37Q364.75-120 340-120H230Zm438.5-411.5Q680-543 680-560t-11.5-28.5Q657-600 640-600t-28.5 11.5Q600-577 600-560t11.5 28.5Q623-520 640-520t28.5-11.5ZM490-620q12.75 0 21.38-8.68 8.62-8.67 8.62-21.5 0-12.82-8.62-21.32-8.63-8.5-21.38-8.5H350q-12.75 0-21.37 8.68-8.63 8.67-8.63 21.5 0 12.82 8.63 21.32 8.62 8.5 21.37 8.5h140Z",
        color: "#f06292",
      },
      {
        id: 17,
        uuid: "category-salary",
        name: "Salary",
        type: 1,
        icon: "bank",
        iconPath: null,
        color: "#00897b",
      },
      {
        id: 18,
        uuid: "category-gifts",
        name: "Gifts",
        type: 1,
        icon: "material:redeem",
        iconPath:
          "M140-277v97h680v-97H140Zm0-443h125q-5-9-8-22.5t-3-24.5q0-47 33-80t79-33q31 0 57 15.5t41 39.5l16 26 17-26q16-25 41-40t54-15q48 0 81 32.5t33 80.5q0 11-2.5 22t-7.5 25h124q24 0 42 18t18 42v480q0 24-18 42t-42 18H140q-24 0-42-18t-18-42v-480q0-24 18-42t42-18Zm0 336h680v-276H571l83 115q8 10 5.5 22T647-503q-10 8-22 6t-20-13L480-683 355-510q-8 11-19.5 13t-22.5-6q-10-8-12.5-20t5.5-22l83-115H140v276Zm264.5-345.5Q420-745 420-767t-15.5-37.5Q389-820 367-820t-37.5 15.5Q314-789 314-767t15.5 37.5Q345-714 367-714t37.5-15.5ZM592-714q23 0 38.5-15.5T646-767q0-22-15.5-37.5T592-820q-21 0-36.5 15.5T540-767q0 22 15.5 37.5T592-714Z",
        color: "#ab47bc",
      },
    ].map((record) =>
      normalizeCategoryRecord({ ...record, createdAt: now, updatedAt: now }),
    ),
  };
}
