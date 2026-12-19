export const people = [
  ["Maya Chen", "Delivery lead"],
  ["Eli Brooks", "Solutions engineer"],
  ["Nora Patel", "QA lead"],
  ["Leo Ortiz", "Data specialist"],
];
export const states = ["Not started", "In progress", "Complete"] as const;
export const lives = ["Active", "Launched", "Archived"] as const;
export const levels = ["Low", "Medium", "High"] as const;
export type Task = {
  id: string;
  title: string;
  owner: string;
  due: string;
  required: boolean;
  status: (typeof states)[number];
  deps: string[];
  mid: string;
  episode: number;
};
export type Issue = {
  id: string;
  title: string;
  task: string;
  owner: string;
  opened: string;
  severity: (typeof levels)[number];
  next: string;
  resolution: string;
};
export type Project = {
  id: string;
  client: string;
  name: string;
  description: string;
  created: string;
  owner: string;
  launch: string;
  life: (typeof lives)[number];
  steps: { id: string; name: string; due: string }[];
  tasks: Task[];
  issues: Issue[];
};
export type EventRow = {
  id: string;
  date: string;
  time: number;
  action: string;
  task: string;
  before: string;
  after: string;
  project: string;
  follow?: { episode: number; sequence: number; escalation: boolean };
};
export type Store = {
  version: 1;
  date: string;
  projects: Project[];
  events: EventRow[];
};
