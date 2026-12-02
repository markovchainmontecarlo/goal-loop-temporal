import type {ProviderLimit} from './authoring-contract.js';
import type {ProviderWait} from './provider-wait.js';
/** Portable goal-workflow values. Workflow-safe: no filesystem, provider or Activity imports. */
import {z,resourceSchema,backendSchema} from './authoring-contract.js';
import {nativeActivityOptionsSchema} from '../tools/activity-options.mjs';

/** The shared Goal assessor may submit a native development task graph. */
const text=z.string().trim().min(1);
const progressTaskSchema=z.strictObject({key:text,title:text,description:text,acceptance:text,dependsOn:z.array(text)});
export const progressAssessmentSchema=z.discriminatedUnion('decision',[
 z.strictObject({decision:z.literal('achieved'),summary:text,context:text}),
 z.strictObject({decision:z.literal('develop'),summary:text,context:text,tasks:z.array(progressTaskSchema).min(1)}),
 z.strictObject({decision:z.literal('blocked'),summary:text,context:text})
]);

/** GOAL.md carries the user's confirmed intent and explicit scope in these sections. */
export const goalSections=['Intent','In scope','Out of scope','Achievement evidence'] as const;
/** An unconfirmed proposal keeps this marker until the user confirms it. */
export const proposedGoalMarker='Status: proposed (unconfirmed)';
/** Refuse a goal document that lacks explicit nonempty scope sections, or, unless it is only a proposal, still carries the proposal marker. */
export function goalDocumentProblem(text:string,{proposal=false}={}):string|undefined {
 if(!proposal&&text.split('\n').some(line=>line.trim().toLowerCase().startsWith('status: proposed')))return 'Goal is still marked as an unconfirmed proposal';
 for(const section of goalSections){
  const body=goalSection(text,section);
  if(body===undefined)return 'Goal lacks section: ## '+section;
  if(!body.trim())return 'Goal section is empty: ## '+section;
 }
}
/** The body of a goal document's level-2 section (case-insensitive heading), or undefined when absent. */
export function goalSection(text:string,section:string):string|undefined {
 const headings=[...text.matchAll(/^##[ \t]+(.+?)[ \t]*$/gm)],at=headings.findIndex(match=>match[1].toLowerCase()===section.toLowerCase());
 if(at<0)return undefined;
 return text.slice(headings[at].index!+headings[at][0].length,headings[at+1]?.index??text.length);
}
/** A continuation goal must be a complete confirmed goal whose ## Intent still contains the original ## Intent body verbatim. */
export function continuationGoalProblem(text:string,original:string):string|undefined {
 const problem=goalDocumentProblem(text);if(problem)return problem;
 const intent=goalSection(original,'Intent')?.trim();
 if(!intent)return 'The original goal has no ## Intent section to preserve';
 if(!goalSection(text,'Intent')!.includes(intent))return 'The continuation ## Intent must contain the original ## Intent body verbatim';
}

const uncertainEffectSchema=z.strictObject({id:z.string().min(1),tool:z.string().min(1),args:z.unknown(),reason:z.string().min(1)});

/** A message refines running work within the confirmed goal. It never answers a decision, confirms or revises the goal, or grants tools. */
export const goalMessageSchema=z.strictObject({
 // Caller-chosen stable identity; resubmitting it after acknowledgment loss returns the prior acknowledgment.
 messageId:z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/,'Message ID uses 1-128 letters, digits, dot, underscore, colon or hyphen'),
 text:z.string().refine(text=>text.trim().length>0,'Message text must be nonempty'),
 // Context for the next assessment, never permission to repeat an uncertain action.
 effects:z.array(uncertainEffectSchema).optional()
});
export type GoalMessageSubmission=z.infer<typeof goalMessageSchema>;

export const goalWorkflowInputSchema=z.strictObject({
 resource:resourceSchema,
 alternating:z.strictObject({order:z.union([z.tuple([z.literal('direct'),z.literal('development')]),z.tuple([z.literal('development'),z.literal('direct')])]),graphPolicy:z.literal('retire-at-phase-boundary')}).optional(),
 // Fresh fixed-mode run: import acknowledged obligations from this exact settled native chain.
 predecessor:z.strictObject({workflowId:z.string().min(1),runId:z.string().min(1)}).optional(),
 sessions:z.strictObject({assess:z.enum(['fresh','continuing']).default('continuing'),work:z.enum(['fresh','continuing']).default('fresh')}).prefault({}),
 // SHA-256 of the exact GOAL.md bytes the user confirmed before start.
 goalSha256:z.string().regex(/^[a-f0-9]{64}$/),
 backend:backendSchema.refine(backend=>backend.kind==='acp','Goal workflow turns use ACP'),
 bounds:z.strictObject({
  // The work phases this execution may dispatch. Each is consumed at dispatch; the initial assessment and the assessment after
  // every work round are not counted. 0 selects assessment only.
  workRounds:z.number().int().nonnegative().safe().default(5),
  passes:z.never({error:"bounds.passes was replaced by bounds.workRounds: passes P permitted at most P-1 work phases, so select workRounds: P-1 (workRounds: 0 is assessment-only); the final assessment is no longer counted"}).optional(),
  // Turn Activities allow 2 × turnTimeoutMs + 30 s, which must stay within the 2^31-1 ms timer limit.
  turnTimeoutMs:z.number().int().min(10000).max(1073726823).optional(),
  // Absent or true keeps the assessment after the last work round. False ends the execution exhausted once its last admitted work
  // round has been dispatched, without another admission or assessment; a lost last work turn stays an unsettled work-turn effect.
  assessAfterLastWork:z.boolean().optional()
 }).prefault({}),
 // Serializable native ActivityOptions for the turn Activity only; admission, archive and Goal Development host Activities keep their owner deadlines.
 // A native timeout shorter than 2 × turnTimeoutMs + 30 s ends the Activity before the host's provider deadline settles the turn.
 activityOptions:nativeActivityOptionsSchema.optional(),
 // Planned mode: before the first work phase of this execution, one shared preparation stage reviews the assessor's plan.
 // Review and update rounds repeat until a review has no High preparation finding, within rounds; then one principles-only check.
 // Goal Development runs the same stage for every new graph, with rounds 3 when this field is absent.
 preparation:z.strictObject({rounds:z.number().int().min(1).max(10).default(3)}).optional(),
 // Durable messages accepted at execution start with messageGoal semantics: sequences 1..n, every later turn includes them and their effects stay unsettled until assessed.
 messages:z.array(goalMessageSchema).max(32).refine(rows=>new Set(rows.map(row=>row.messageId)).size===rows.length,'Initial message IDs must be unique').optional(),
 // One live, turn-scoped warning steered into each direct work turn still active afterMs after its provider starts. It never enters messages,
 // requests or prompts, so no other turn receives it and nothing announces it in advance.
 workWarning:z.strictObject({afterMs:z.number().int().min(1000),text:z.string().refine(text=>text.trim().length>0,'Warning text must be nonempty')}).optional(),
}).refine(input=>!input.workWarning||input.bounds.turnTimeoutMs===undefined||input.workWarning.afterMs<input.bounds.turnTimeoutMs,{message:'workWarning.afterMs must be shorter than bounds.turnTimeoutMs',path:['workWarning','afterMs']});
export type GoalWorkflowInput=z.input<typeof goalWorkflowInputSchema>;

/** observationIds are current concrete native/artifact references, or scoped domain observation IDs. */
const citation=z.strictObject({claim:z.string().min(1),observationIds:z.array(z.string())});
/** A concrete authority this run cannot supply: the fixed goal, accepted scope or checks, pinned execution resources or effect grants. */
export const authorityKinds=['goal','scope','checks','resources','grants'] as const;
const authorityRequest=z.strictObject({kind:z.enum(authorityKinds),required:z.string().min(1).describe('The exact authority that would have to change.'),observationIds:z.array(z.string()).describe('Observations from this turn that establish the conflict.')}).nullable();
export const assessmentReportSchema=z.strictObject({
 decision:z.enum(['achieved','continue']),
 achieved:z.array(citation),
 remaining:z.array(z.string()),
 progress:z.string().min(1),
 scope:z.strictObject({withinScope:z.boolean().describe("Whether work respects the confirmed intent, scope and granted effects; ordinary in-scope limitations do not make this false."),concerns:z.array(z.string()).describe("Only unresolved conflicts with confirmed intent, scope or granted effects. Put ordinary defects, failing checks and repairable limitations in remaining and nextWork; retained approval needs no new decision.")}),
 effects:z.array(z.strictObject({id:z.string(),state:z.enum(['settled','uncertain']),observationIds:z.array(z.string()),explanation:z.string()})),
 nextWork:z.string(),
 // Choices made within admitted discretion; later assessments treat them as context, never as new authority.
 assumptions:z.array(z.string()),
 authority:authorityRequest,
 // A continuing assessment whose remaining work waits on an external event: the Workflow holds a durable Temporal timer until then.
 wait:z.strictObject({until:z.iso.datetime({offset:true}).describe('When to assess again, as an ISO 8601 timestamp.'),reason:z.string().min(1).describe('The external event being waited for, in plain words.')}).nullable().optional().describe('With continue only: wait until this time before the next assessment instead of dispatching work; a message ends the wait early. No work round is spent.')
});
export type AssessmentReport=z.infer<typeof assessmentReportSchema>;
export const workReportSchema=z.strictObject({
 outcome:z.enum(['progressed','no-progress']),
 summary:z.string().min(1),
 contribution:z.string(),
 verification:z.array(citation),
 // Questions resolved within admitted discretion, recorded for the next assessment.
 assumptions:z.array(z.string())
});
export type WorkReport=z.infer<typeof workReportSchema>;

/** An action whose outcome the host could not establish; a later assessment settles it through actual observation. */
export type UncertainEffect={id:string;tool:string;args:unknown;reason:string};
/** The current confirmed goal: its exact retained text, revision and SHA-256. */
export type ConfirmedGoal={revision:number;sha256:string;text:string};
export type GoalSessionCheckpoint={channel:string;id:string;binding:unknown;replyHash:string;assistantCount?:number;usage?:{used:number;size:number}};
/** ACP conversation continuity: reused peer, resumed saved session, or the reason a fresh session replaced the saved one. */
export type ConversationContinuity={reused:boolean;resumed:boolean;recovery:string|null};
export type TurnEvidence={directory:string;runId?:string;activityId:string;attempt:number;sessionId?:string;continuity?:ConversationContinuity};
/** A user message accepted by the messageGoal Update; sequence orders messages across the whole logical goal. */
export type GoalMessage={messageId:string;sequence:number;text:string;effects?:UncertainEffect[]};
export type GoalMessageAcknowledgment={messageId:string;sequence:number;state:'accepted'};
/** effects: uncertain actions no observing assessment has settled yet. review: the latest working attempt, with its reason when it did not complete. messageSequence: the latest message this turn's prompt includes. */
/** Development work-phase evidence. state is an internal observation, never a Goal terminal state.
 * graph is the accepted task graph whose native tasks remain authoritative until settled; attempt counts its child executions. */
type Pin={path:string;sha256:string};
/** The shared preparation stage's record: pins only. Graphs, outcome, reuse key and unresolved findings derive from the pinned files.
 * workflowId marks the execution whose stage finished it. */
export type GoalPreparationEvidence={rounds:{review:Pin;reconciliation?:Pin}[];alignment?:{review:Pin;reconciliation?:Pin};artifacts:{live:Pin;retained:Pin}[];workflowId?:string};
/** Derived view of a preparation record for the assessor: evidence, not authority. */
export type GoalPreparationSummary={outcome:'review-incomplete'|'reviewed'|'review-bound-exhausted';rounds:number;next?:string;unresolved:unknown[]};
/** One acknowledged step of the preparation stage. The Activity derives the next step from the pinned record; reviewed has nothing left to run. */
export type GoalPreparationStep=
 |{state:'advanced'|'reviewed';evidence:GoalPreparationEvidence;next?:'review'|'reconcile'|'alignment'|'align-reconcile';finalGraph?:Pin}
 |{state:'incomplete';step:'review'|'reconcile'|'alignment'|'align-reconcile';reason:string;kind?:string;evidence?:GoalPreparationEvidence;providerLimit?:ProviderLimit;preDispatchRefusal?:boolean;effects?:UncertainEffect[]};
export type GoalDevelopmentEvidence={providerLimit?:ProviderLimit;effects?:UncertainEffect[];retired?:GoalDevelopmentEvidence[];kind:'development';state:'complete'|'incomplete';handoff?:{path:string;sha256:string};graph?:{path:string;sha256:string};directory?:string;attempt?:number;child?:{workflowId:string;runId?:string};executions:unknown[];repositories:unknown[];unfinished?:string[];delivered?:GoalDevelopmentDelivery[];releases?:unknown[];reason?:string};
/** A delivered target of a task: acknowledged by the child result, or established only by later native/Git readback (never a fabricated receipt). */
export type GoalDevelopmentDelivery={reference?:unknown;id:string;target:number;commit?:string;source:'acknowledged'|'readback';proven:boolean};
/** A prepared development graph (its handoff retained) that is not settled. Its native tasks stay authoritative: achievement waits for it and the next work phase continues it.
 * Preparation that never retained a handoff leaves no open graph, so a fresh assessment can submit one. */
export const openDevelopmentGraph=(development?:GoalDevelopmentEvidence):development is GoalDevelopmentEvidence&{handoff:{path:string;sha256:string}}=>!!development&&development.state!=='complete'&&!!development.handoff;
/** Whether an accepted assessment can dispatch another work phase. Shared by provider correction and host acknowledgment. */
export const assessmentCanWork=(report:AssessmentReport,request:{finalAssessment?:boolean}):boolean=>report.decision==='continue'&&report.scope.withinScope&&!report.scope.concerns.length&&!report.effects.some(effect=>effect.state==='uncertain')&&request.finalAssessment===false;
/** iteration: the monotonic attempt index (identity only). workRounds: the admitted allowance; workRoundsUsed: work phases dispatched so far.
 * finalAssessment: no work round remains, so this assessment can only decide achievement or report remaining work. */
export type GoalTurnRequest={reviewedPreparation?:GoalPreparationEvidence;preparation?:{kind:'review'|'reconcile'|'alignment'|'align-reconcile';context:unknown};frozenChecks?:string[];development?:GoalDevelopmentEvidence;developmentTemplate?:{path:string;sha256:string};input:GoalWorkflowInput;role:'assess'|'work';iteration:number;workRounds?:number;workRoundsUsed?:number;finalAssessment?:boolean;workFailure?:string;checkpoint?:GoalSessionCheckpoint;goal:ConfirmedGoal;assessment?:AssessmentReport;work?:WorkReport;effects?:UncertainEffect[];archive?:string;review?:{workflowId?:string;runId?:string;activityId:string;attempt:number;incomplete?:string};messages?:GoalMessage[];messageSequence?:number;failures?:GoalAttemptFailure[]};
export type GoalTurnResult=
 |{state:'complete';role:'assess';report:AssessmentReport;effects:UncertainEffect[];evidence:TurnEvidence;checkpoint?:GoalSessionCheckpoint;developmentGraph?:{path:string;sha256:string}}
 |{state:'complete';role:'work';report:WorkReport;evidence:TurnEvidence;checkpoint?:GoalSessionCheckpoint}
 // GOAL.md no longer matches the confirmed revision; no provider ran.
 |{state:'goal-edited';text:string;sha256:string}
 |{state:'preparation';value:unknown;evidence:TurnEvidence}
 |{state:'incomplete';kind:string;reason:string;providerLimit?:ProviderLimit;preDispatchRefusal?:boolean;effects?:UncertainEffect[];evidence?:TurnEvidence};
/** refused.kind: 'authority' when the admitted configuration or fixed goal identity differs; 'unavailable' for operational failure. */
export type GoalPredecessorState={frozenChecks?:string[];development?:GoalDevelopmentEvidence;reviewedPreparation?:GoalPreparationEvidence;effects:UncertainEffect[];review?:GoalTurnRequest['review'];work?:WorkReport;incomplete?:string;pendingMessages:GoalMessage[]};
export type GoalAdmission={state:'admitted';goal:ConfirmedGoal;restored?:boolean;frozenChecks?:string[];predecessor?:GoalPredecessorState}|{state:'refused';kind:'authority'|'unavailable';reason:string};
/** A retained, serializable attempt failure; it is evidence for the next attempt, not a terminal state. workRound: work rounds dispatched when it occurred. */
export type GoalAttemptFailure={iteration:number;workRound:number;stage:string;reason:string};

/** The two application terminal reasons; settled native cancellation is the third outcome. */
export type GoalTerminalState='achieved'|'exhausted';
/** Whether the latest attempt produced a valid assessment ('valid'), could not ('unavailable'), or was prevented by an authority conflict. */
export type GoalAssessmentAvailability='valid'|'unavailable'|'prevented';
/** workRoundsUsed: work phases dispatched; assessments: logical assessment attempts started; iteration: monotonic attempt index. */
export type GoalWorkflowStatus={providerWait?:ProviderWait;wait?:{until:string;reason:string};phase:'admitting'|'assessing'|'preparing'|'working'|'pacing'|'waiting'|GoalTerminalState;iteration:number;workRounds:number;workRoundsUsed:number;assessments:number;archive?:string;goal?:ConfirmedGoal;assessment?:AssessmentReport;assessmentAvailability?:GoalAssessmentAvailability;failures:GoalAttemptFailure[];reason?:string;messageSequence:number};
export type GoalWorkflowResult={frozenChecks?:string[];unadmittedPredecessor?:{workflowId:string;runId:string};effects:UncertainEffect[];review?:GoalTurnRequest['review'];work?:WorkReport;incomplete?:string;pendingMessages:GoalMessage[];development?:GoalDevelopmentEvidence;reviewedPreparation?:GoalPreparationEvidence;state:GoalTerminalState;workRounds:number;workRoundsUsed:number;assessments:number;goal?:ConfirmedGoal;assessment?:AssessmentReport;assessmentAvailability:GoalAssessmentAvailability;authority?:{kind:string;required:string};unsettled:string[];unevaluatedMessages?:number[];failures:GoalAttemptFailure[];reason:string;evidence:TurnEvidence[];archive?:string};

/** Internal native continuation envelope; accepted only when Temporal identifies the predecessor run. Messages cross every rollover in full;
 * workRoundsUsed, assessments and opportunityAttempts (unsettled attempts at the current assessment opportunity) are never reset. */
export type GoalContinuation={frozenChecks?:string[];inheritedMessages?:GoalMessage[];predecessorAdmitted?:boolean;assessedMessageSequence?:number;workDriver?:string;development?:GoalDevelopmentEvidence;reviewedPreparation?:GoalPreparationEvidence;previousRunId:string;archive?:string;archiveFailure?:string;goal?:ConfirmedGoal;iteration:number;workRoundsUsed:number;assessments:number;opportunityAttempts:number;checkpoints?:Partial<Record<'assess'|'work',GoalSessionCheckpoint>>;effects:UncertainEffect[];assessment?:AssessmentReport;assessmentAvailability?:GoalAssessmentAvailability;work?:WorkReport;review?:GoalTurnRequest["review"];incomplete?:string;evidence:TurnEvidence[];messages?:GoalMessage[];failures?:GoalAttemptFailure[];unassessed?:number[]};

const citations=(rows:{observationIds:string[]}[])=>rows.flatMap(row=>row.observationIds);
/** Structural corroboration only: citations name this turn's actual observations. Agent judgment covers meaning.
 * development: the current work-phase evidence; achievement requires its graph settled. */
export function assessmentProblem(report:AssessmentReport,observed:ReadonlySet<string>|boolean,effects:readonly UncertainEffect[],development?:GoalDevelopmentEvidence):string|undefined {
 const authority=report.authority?.observationIds??[];
 if(typeof observed!=='boolean'&&[...citations(report.achieved),...citations(report.effects),...authority].some(id=>!observed.has(id)))return 'Assessment cites observations not made in this turn';
 if(observed===false&&(report.decision==='achieved'||report.authority!==null||report.effects.some(row=>row.state==='settled')))return 'Achievement, authority conflicts and settled effects require fresh non-context observation in this turn';
 const ids=report.effects.map(row=>row.id);if(ids.length!==effects.length||effects.some(effect=>!ids.includes(effect.id)))return 'Assessment must address exactly the supplied uncertain effects';
 if(report.effects.some(row=>row.state==='settled'&&!row.observationIds.length))return 'A settled effect requires an actual observation';
 if(report.decision==='achieved'&&(report.remaining.length||!report.scope.withinScope||report.scope.concerns.length||report.effects.some(row=>row.state!=='settled')||!report.achieved.length||report.achieved.some(row=>!row.observationIds.length)||report.authority))return 'Achievement requires cited current evidence, nothing remaining and no unresolved scope, effect or authority issue';
 if(report.decision==='achieved'&&openDevelopmentGraph(development))return 'Achievement requires the current development graph settled; continue with repair of its unfinished tasks';
 if(report.authority!==null&&(!report.authority||!report.authority.observationIds.length))return 'An authority conflict requires the exact incompatible authority and current observations establishing it';
}
export function workProblem(report:WorkReport,observed:ReadonlySet<string>|boolean):string|undefined {
 if(typeof observed!=='boolean'&&citations(report.verification).some(id=>!observed.has(id)))return 'Work cites observations not made in this turn';
}
