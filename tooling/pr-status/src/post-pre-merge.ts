// The pre-merge pipeline runs this only after every check passed: a failed
// check skips it, so no status is posted, and a missing status blocks merging.
import { currentPullRequest, postStatus, runTask } from "./pull-request.ts";

runTask("status:pre-merge", () => {
	const pr = currentPullRequest();
	postStatus(pr.headRefOid, "pre-merge", true, "Pre-merge checks passed");
	return true;
});
