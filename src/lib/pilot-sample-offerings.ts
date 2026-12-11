/** Keep the old illustrative and demonstration records available to staff and existing enrolments. */
export function nonSampleOfferingSql(column: "c.code" | "p.code" | "code") {
  return `UPPER(${column}) NOT LIKE 'DEMO%' AND UPPER(${column}) NOT LIKE 'UCC-DEMO%' AND UPPER(${column}) NOT LIKE 'UCC-ILL-%'`;
}
