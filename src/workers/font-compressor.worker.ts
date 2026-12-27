/// <reference lib="webworker" />
import { type Job, type Reply, type Stage, messages } from "../lib/font-model";
import { inspect, ensure, verify } from "./sfnt";
import { decode, encode } from "./containers";
import { subset } from "./harfbuzz";
const worker = self as unknown as DedicatedWorkerGlobalScope;
const send = (data: Reply, transfer: Transferable[] = []) => worker.postMessage(data, transfer);
worker.onmessage = async (event: MessageEvent<Job>) => {
  const job = event.data;
  let failure = "badFont";
  const progress = (stage: Stage) => send({ stage });
  try {
    progress("inspect");
    const bytes = await decode(job.buffer);
    const source = inspect(bytes);
    if (job.kind === "inspect") {
      send({ result: { info: source.info } });
      return;
    }
    ensure(job.format !== "ttf" || source.info.outline === "TrueType", "cff");
    ensure(job.points.length, "failed");
    failure = "failed";
    progress("subset");
    const sfnt = await subset(bytes, job.points);
    progress("pack");
    const buffer = await encode(sfnt, job.format);
    progress("verify");
    failure = "output";
    ensure(buffer.byteLength, "output");
    const output = inspect(await decode(buffer));
    verify(source, output, job.points);
    send({ result: { info: output.info, buffer } }, [buffer]);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    send({
      error:
        code === "badFont" && failure === "output"
          ? "output"
          : Object.hasOwn(messages, code)
            ? code
            : failure,
    });
  }
};
