/** Keep the author’s original text available in Studio. Hide specific AI review notes from learners. */
export function learnerActivityInstructions(value: string) {
  return value
    .replace(/(^|\n)\s*Proposed task for facilitator review,\s*(\d+\s+minutes):\s*/gi, "$1Time: $2.\n\n")
    .replace(/(^|\n)\s*For facilitator review:\s*/gi, "$1")
    .replace(/\bThis proposed task[^.?!\n]{0,150}\brequires? facilitator approval[.!]?\s*/gi, "")
    .replace(/\bThe facilitator (?:should|must) approve (?:the task|these materials)[^.?!\n]{0,160}\bbefore (?:use|publication)[.!]?\s*/gi, "")
    .replace(/\bProposed resources(?: for facilitator review)?(?: are\b|:)/gi, "Resources:")
    .replace(/\bProposed evidence:/gi, "Evidence:")
    .replace(/\bProposed (?:review )?criteria:/gi, "Review criteria:")
    .replace(/\bproposed evidence\b/gi, "evidence")
    .replace(/([.!?])\s+(?=(?:Choose|Prepare|Rehearse|Seek|Retain|Submit|Upload)\b|Resources:)/g, "$1\n\n")
    .trim();
}

export function requestsPracticalEvidence(value: string) {
  return /\b(?:upload|attach|submit|retain)\s+[^.?!\n]{0,150}\b(?:files?|documents?|lesson plans?|(?:the|a|your) plans?|recordings?|discussion records?|reports?|portfolios?|notebooks?|images?|(?:original|revised) versions?|slides?|evidence)\b/i.test(value);
}

export function uploadTaskInstructions(value: string) {
  const instructions = learnerActivityInstructions(value)
    .replace(/(?:^|(?<=[.?!])\s+)(?:Complete|Answer)\s+(?:the\s+)?[^.?!\n]{0,85}\b(?:scenario items|knowledge check|quiz questions|quiz)\b[^.?!\n]{0,160}[.?!]?/gi, "")
    .trim();
  return instructions || "Complete the practical task described in the lesson. Combine the required evidence into one file and upload it below.";
}
