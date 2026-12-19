import { type Store, type Project } from "./model";
const rows = [
  [
    "Juniper Logistics",
    "Fleet operations rollout",
    "22",
    "Confirm depot scope|Map vehicle IDs|Import driver roster|Validate route assignments|Approve dispatch workflow|Train shift leads",
    2,
    "16",
  ],
  [
    "Meridian Works",
    "Workforce onboarding",
    "24",
    "Define access roles|Prepare user export|Configure permissions|Approve payroll mapping|Run onboarding pilot|Collect sign-off",
    3,
    "17",
  ],
  [
    "Cedarline Foods",
    "Inventory integration",
    "30",
    "Review warehouse codes|Connect catalog|Map storage zones|Test stock reconciliation|Approve count variance|Publish training guide",
    4,
    "23",
  ],
  [
    "Horizon Learning",
    "Learning portal setup",
    "21",
    "Define courses|Load faculty directory|Enable course access|Verify student journeys|Approve portal",
    5,
    "20",
  ],
  [
    "Brookfield Creative",
    "Agency workspace",
    "31",
    "Schedule discovery|Draft team structure|Plan asset import|Review sharing rules|Outline agency training",
    0,
    "21",
  ],
  [
    "Northstar Manufacturing",
    "Plant scheduling",
    "14",
    "Audit shift codes|Load facility data|Configure rotations|Test handoffs|Approve schedule",
    5,
    "12",
  ],
] as const;
export const date = (day: string) => "2026-12-" + day;
export function fixture(): Store {
  const projects = rows.map(([client, name, day, list, n, d], i): Project => {
    const id = "p" + i,
      launch = date(day),
      owner = String(i % 4);
    const steps = ["Discovery", "Configuration", "Validation", "Go-live"].map(
      (name, j) => ({
        id: id + "m" + j,
        name,
        due: [
          date(i === 4 ? "21" : "09"),
          date(i === 4 ? "24" : d),
          date(String(Math.min(+day, +d + 4))),
          launch,
        ][j],
      }),
    );
    return {
      id,
      client,
      name,
      owner,
      launch,
      description: [
        "Coordinate dispatch access and route validation across three depots.",
        "Prepare the first cohort for self-service onboarding.",
        "Reconcile inventory across two distribution hubs.",
        "Open the course portal for winter enrollment.",
        "Plan a shared workspace for three creative teams.",
        "Roll out shift planning across two plants.",
      ][i],
      created: date("01"),
      life: i === 5 ? "Launched" : "Active",
      steps,
      tasks: list
        .split("|")
        .map((title, j) => ({
          id: id + j,
          title,
          owner: j === n ? owner : String((i + j) % 4),
          due:
            j < n
              ? date(j === 0 ? "09" : String(10 + j))
              : j === n
                ? date(d)
                : j === n + 1 && i === 0
                  ? date("18")
                  : j < 5
                    ? steps[[0, 1, 1, 2, 2][j]].due
                    : launch,
          required: i !== 4 && (j < 5 || i === 1),
          status:
            j < n
              ? "Complete"
              : j === n && i !== 4
                ? "In progress"
                : "Not started",
          deps: j ? [id + (j - 1)] : [],
          mid: steps[[0, 1, 1, 2, 2, 3][j]].id,
          episode: 0,
        })),
      issues:
        i === 0 || i === 2
          ? [
              {
                id: id + "b",
                task: id + (i ? 1 : 2),
                title: i ? "Catalog token expired" : "Missing driver IDs",
                owner,
                opened: date("12"),
                severity: i ? "Medium" : "High",
                next: i ? "Refresh connection" : "Request corrected roster",
                resolution: i ? "Reconnected and verified catalog" : "",
              },
            ]
          : [],
    };
  });
  return {
    version: 1,
    date: date("18"),
    projects,
    events: [2, 1].map((sequence) => ({
      id: "e" + sequence,
      project: "p1",
      task: "p13",
      time: 1797379200000 + sequence * 86400000,
      date: date(String(15 + sequence)),
      action: "Simulated follow-up #" + sequence,
      before: "",
      after:
        sequence === 1
          ? "Requested mapping review"
          : "Requested revised approval date",
      follow: { sequence, episode: 0, escalation: false },
    })),
  };
}
