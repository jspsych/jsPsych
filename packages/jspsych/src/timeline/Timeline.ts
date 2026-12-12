import { DataCollection } from "../modules/data/DataCollection";
import {
  repeat,
  sampleWithReplacement,
  sampleWithoutReplacement,
  shuffle,
  shuffleAlternateGroups,
  shuffleWithConstraints,
} from "../modules/randomization";
import { TimelineNode } from "./TimelineNode";
import { Trial } from "./Trial";
import { PromiseWrapper } from "./util";
import {
  SampleOptions,
  TimelineArray,
  TimelineDescription,
  TimelineNodeDependencies,
  TimelineNodeStatus,
  TimelineVariable,
  TrialDescription,
  TrialResult,
  isTimelineDescription,
  isTrialDescription,
} from ".";

const sampleTypes = [
  "custom",
  "with-replacement",
  "without-replacement",
  "fixed-repetitions",
  "alternate-groups",
  "shuffle-with-constraints",
];

/** Applies a timeline's `sample` parameter to the indices of its timeline variables. */
function sampleOrder(
  order: number[],
  sample: SampleOptions,
  timelineVariables: Record<string, any>[]
): number[] {
  switch (sample.type) {
    case "custom":
      return sample.fn(order);

    case "with-replacement":
      return sampleWithReplacement(order, sample.size, sample.weights);

    case "without-replacement":
      return sampleWithoutReplacement(order, sample.size);

    case "fixed-repetitions":
      return repeat(order, sample.size);

    case "alternate-groups":
      return shuffleAlternateGroups(sample.groups, sample.randomize_group_order);

    case "shuffle-with-constraints": {
      if ("size" in sample) {
        throw new Error("use `repetitions` instead of `size` to set how often each item appears.");
      }
      // The constraints are about the timeline variables, not their indices
      const items = repeat(order, sample.repetitions ?? 1).map(
        (index: number) => timelineVariables[index]
      );
      const toIndex = (item: Record<string, any>) => timelineVariables.indexOf(item);
      const constraints = Array.isArray(sample.constraints)
        ? sample.constraints.map((constraint) =>
            constraint && constraint.by === undefined ? { ...constraint, by: toIndex } : constraint
          )
        : sample.constraints;
      return shuffleWithConstraints(items, constraints, sample.max_attempts).map(toIndex);
    }
  }
}

export class Timeline extends TimelineNode {
  public readonly children: TimelineNode[] = [];
  public readonly description: TimelineDescription;

  constructor(
    dependencies: TimelineNodeDependencies,
    description: TimelineDescription | TimelineArray,
    public readonly parent?: Timeline
  ) {
    super(dependencies);
    this.description = Array.isArray(description) ? { timeline: description } : description;
    this.initializeParameterValueCache();
  }

  private currentChild?: TimelineNode;
  private shouldAbort = false;

  public async run() {
    if (typeof this.index === "undefined") {
      // We're the first timeline node to run. Otherwise, another node would have set our index
      // right before running us.
      this.index = 0;
    }

    this.status = TimelineNodeStatus.RUNNING;

    const { conditional_function, loop_function, repetitions = 1 } = this.description;

    // Generate initial timeline variable order so the first set of timeline variables is already
    // available to the `on_timeline_start` and `conditional_function` callbacks
    let timelineVariableOrder = this.generateTimelineVariableOrder();
    this.setCurrentTimelineVariablesByIndex(timelineVariableOrder[0]);
    let isInitialTimelineVariableOrder = true; // So we don't regenerate the order in the first iteration

    let currentLoopIterationResults: TrialResult[];

    if (!conditional_function || conditional_function()) {
      this.onStart();

      for (let repetition = 0; repetition < repetitions; repetition++) {
        do {
          currentLoopIterationResults = [];

          // Generate a new timeline variable order in each iteration except for the first one where
          // it has been done before
          if (isInitialTimelineVariableOrder) {
            isInitialTimelineVariableOrder = false;
          } else {
            timelineVariableOrder = this.generateTimelineVariableOrder();
          }

          for (const timelineVariableIndex of timelineVariableOrder) {
            this.setCurrentTimelineVariablesByIndex(timelineVariableIndex);

            for (const childNodeDescription of this.description.timeline) {
              const childNode = this.instantiateChildNode(childNodeDescription);

              const previousChild = this.currentChild;
              this.currentChild = childNode;
              childNode.index = previousChild
                ? previousChild.getLatestNode().index + 1
                : this.index;

              await childNode.run();
              // @ts-expect-error TS thinks `this.status` must be `RUNNING` now, but it might have
              // changed while `await`ing
              if (this.status === TimelineNodeStatus.PAUSED) {
                await this.resumePromise.get();
              }
              if (this.shouldAbort) {
                this.status = TimelineNodeStatus.ABORTED;
                return;
              }

              currentLoopIterationResults.push(...this.currentChild.getResults());
            }
          }
        } while (loop_function && loop_function(new DataCollection(currentLoopIterationResults)));
      }

      this.onFinish();
    }

    this.status = TimelineNodeStatus.COMPLETED;
  }

  private onStart() {
    if (this.description.on_timeline_start) {
      this.description.on_timeline_start();
    }
  }

  private onFinish() {
    if (this.description.on_timeline_finish) {
      this.description.on_timeline_finish();
    }
  }

  pause() {
    if (this.currentChild instanceof Timeline) {
      this.currentChild.pause();
    }
    this.status = TimelineNodeStatus.PAUSED;
  }

  private resumePromise = new PromiseWrapper();
  resume() {
    if (this.status == TimelineNodeStatus.PAUSED) {
      if (this.currentChild instanceof Timeline) {
        this.currentChild.resume();
      }
      this.status = TimelineNodeStatus.RUNNING;
      this.resumePromise.resolve();
    }
  }

  /**
   * If the timeline is running or paused, aborts the timeline after the current trial has completed
   */
  abort() {
    if (this.status === TimelineNodeStatus.RUNNING || this.status === TimelineNodeStatus.PAUSED) {
      if (this.currentChild instanceof Timeline) {
        this.currentChild.abort();
      }

      this.shouldAbort = true;
      if (this.status === TimelineNodeStatus.PAUSED) {
        this.resume();
      }
    }
  }

  private instantiateChildNode(
    childDescription: TimelineDescription | TimelineArray | TrialDescription
  ) {
    const newChildNode = isTimelineDescription(childDescription)
      ? new Timeline(this.dependencies, childDescription, this)
      : new Trial(this.dependencies, childDescription, this);

    this.children.push(newChildNode);
    return newChildNode;
  }

  private currentTimelineVariables: Record<string, any>;
  private setCurrentTimelineVariablesByIndex(index: number | null) {
    this.currentTimelineVariables = {
      ...this.parent?.getAllTimelineVariables(),
      ...(index === null ? undefined : this.description.timeline_variables[index]),
    };
  }

  /**
   * If the timeline has timeline variables, returns the order of `timeline_variables` array indices
   * to be used, according to the timeline's `sample` setting. If the timeline has no timeline
   * variables, returns `[null]`.
   */
  private generateTimelineVariableOrder() {
    const timelineVariableLength = this.description.timeline_variables?.length;
    if (!timelineVariableLength) {
      return [null];
    }

    let order = [...Array(timelineVariableLength).keys()];

    const sample = this.description.sample;

    if (sample) {
      if (!sampleTypes.includes(sample.type)) {
        throw new Error(
          `Invalid type "${sample.type}" in timeline sample parameters. Valid options for type are "custom", "with-replacement", "without-replacement", "fixed-repetitions", "alternate-groups", and "shuffle-with-constraints"`
        );
      }
      try {
        order = sampleOrder(order, sample, this.description.timeline_variables);
      } catch (error) {
        // Errors from user-defined functions are passed on as they are
        if (sample.type !== "custom" && error instanceof Error) {
          error.message = `Invalid \`sample\` parameter of type "${sample.type}" in a timeline: ${error.message}`;
        }
        throw error;
      }
    }

    if (this.description.randomize_order) {
      if (sample?.type === "alternate-groups" || sample?.type === "shuffle-with-constraints") {
        // Shuffling the order would undo the alternation or break the constraints
        console.warn(
          `\`randomize_order\` is ignored because the timeline uses \`${sample.type}\` sampling, which already randomizes the order.`
        );
      } else {
        order = shuffle(order);
      }
    }

    for (const index of order) {
      if (this.description.timeline_variables[index] === undefined) {
        throw new Error(
          `The timeline's "${sample?.type}" sampling selected index ${index}, but there are only ${timelineVariableLength} sets of timeline variables (indices start at 0).`
        );
      }
    }

    return order;
  }

  /**
   * Returns the current values of all timeline variables, including those from parent timelines
   */
  public getAllTimelineVariables() {
    return this.currentTimelineVariables;
  }

  public evaluateTimelineVariable(variable: TimelineVariable) {
    if (this.currentTimelineVariables?.hasOwnProperty(variable.name)) {
      return this.currentTimelineVariables[variable.name];
    }
    throw new Error(`Timeline variable ${variable.name} not found.`);
  }

  public getResults() {
    const results: TrialResult[] = [];
    for (const child of this.children) {
      if (child instanceof Trial) {
        const childResult = child.getResult();
        if (childResult) {
          results.push(childResult);
        }
      } else if (child instanceof Timeline) {
        results.push(...child.getResults());
      }
    }

    return results;
  }

  /**
   * Returns the naive progress of the timeline (as a fraction), without considering conditional or
   * loop functions.
   */
  public getNaiveProgress() {
    if (this.status === TimelineNodeStatus.PENDING) {
      return 0;
    }

    const activeNode = this.getLatestNode();
    if (!activeNode) {
      return 1;
    }

    let completedTrials = activeNode.index;
    if (activeNode.getStatus() === TimelineNodeStatus.COMPLETED) {
      completedTrials++;
    }

    return Math.min(completedTrials / this.getNaiveTrialCount(), 1);
  }

  /**
   * Recursively computes the naive number of trials in the timeline, without considering
   * conditional or loop functions.
   */
  public getNaiveTrialCount() {
    // Since child timeline nodes are instantiated lazily, we cannot rely on them but instead have
    // to recurse the description programmatically.

    const getTrialCount = (description: TimelineArray | TimelineDescription | TrialDescription) => {
      const getTimelineArrayTrialCount = (description: TimelineArray) =>
        description
          .map((childDescription) => getTrialCount(childDescription))
          .reduce((a, b) => a + b);

      if (Array.isArray(description)) {
        return getTimelineArrayTrialCount(description);
      }

      if (isTrialDescription(description)) {
        return 1;
      }
      if (isTimelineDescription(description)) {
        let conditionCount = description.timeline_variables?.length || 1;

        switch (description.sample?.type) {
          case "with-replacement":
          case "without-replacement":
            conditionCount = description.sample.size;
            break;

          case "fixed-repetitions":
            conditionCount *= description.sample.size;
            break;

          case "shuffle-with-constraints":
            conditionCount *= description.sample.repetitions ?? 1;
            break;

          case "alternate-groups":
            // Sampling stops when the shortest group runs out
            conditionCount = description.sample.groups.length
              ? description.sample.groups.length *
                Math.min(...description.sample.groups.map((group) => group.length))
              : 0;
            break;
        }

        return (
          getTimelineArrayTrialCount(description.timeline) *
          (description.repetitions ?? 1) *
          conditionCount
        );
      }
      return 0;
    };

    return getTrialCount(this.description);
  }

  public getLatestNode() {
    return this.currentChild?.getLatestNode() ?? this;
  }

  public getActiveTimelineByName(name: string) {
    if (this.description.name === name) {
      return this;
    }

    return this.currentChild?.getActiveTimelineByName(name);
  }
}
