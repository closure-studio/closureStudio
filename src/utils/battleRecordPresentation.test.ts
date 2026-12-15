import { battleRecordSuccessRate } from "./battleRecordPresentation";

test.each([
  [0, 0, { kind: "new" }],
  [0, 10, { kind: "rate", value: 0 }],
  [8, 10, { kind: "rate", value: 80 }],
  [2, 3, { kind: "rate", value: 67 }],
  [12, 10, { kind: "invalid" }],
  [1, 0, { kind: "invalid" }],
  [3, 0, { kind: "invalid" }],
] as const)("成功率 %i/%i → %j", (success_count, total_count, expected) => {
  expect(
    battleRecordSuccessRate({ success_count, total_count, adopter_count: 1 }),
  ).toEqual(expected);
});
