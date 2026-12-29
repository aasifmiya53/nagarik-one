
// ============================================
// NAGARIK ONE - PUBLIC VOICE STORAGE
// Supabase database storage
// ============================================

const STORE_NAME = "complaint";
const PROJECT_STORE = "project";
const POLL_VOTE_STORE = "vote";
const SETTINGS_STORE = "setting";
const SUGGESTION_STORE = "suggestion";

const pvdb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const pvBlobs = new Map();

const pvCheck = (result) => {
    if (result.error) {
        throw new Error(result.error.message);
    }

    return result.data;
};

const now = () => new Date().toISOString();

// ============================================
// GET DATA
// ============================================

async function pvList(kind) {
    const rows = pvCheck(
        await pvdb
            .from("pv")
            .select()
            .eq("kind", kind)
            .order("id")
    );

    return Promise.all(
        rows.map(async (row) => {
            const item = {
                ...(row.data || {}),
                id: row.id
            };

            // LOAD COMPLAINT MEDIA

            if (item.mediaPath) {
                if (!pvBlobs.has(item.mediaPath)) {
                    const url = pvdb.storage
                        .from("pv")
                        .getPublicUrl(item.mediaPath).data.publicUrl;

                    pvBlobs.set(
                        item.mediaPath,
                        fetch(url)
                            .then(response =>
                                response.ok ? response.blob() : null
                            )
                            .catch(() => null)
                    );
                }

                item.mediaBlob = await pvBlobs.get(item.mediaPath);
            }

            return item;
        })
    );
}

// ============================================
// ADD / UPDATE / DELETE
// ============================================

async function pvAdd(kind, data) {
    const result = await pvdb
        .from("pv")
        .insert({
            kind,
            data
        })
        .select("id")
        .single();

    return pvCheck(result).id;
}

async function pvUpdate(id, changes) {
    const row = pvCheck(
        await pvdb
            .from("pv")
            .select("data")
            .eq("id", Number(id))
            .single()
    );

    const data = {
        ...(row.data || {}),
        ...changes
    };

    delete data.id;
    delete data.mediaBlob;

    const updated = pvCheck(
        await pvdb
            .from("pv")
            .update({ data })
            .eq("id", Number(id))
            .select("id")
    );

    if (!updated || !updated.length) {
        throw new Error(
            "Update not permitted. Check Supabase permissions."
        );
    }

    return true;
}

async function pvDelete(id) {
    const rows = pvCheck(
        await pvdb
            .from("pv")
            .delete()
            .eq("id", Number(id))
            .select("data")
    );

    if (!rows || !rows.length) {
        throw new Error(
            "Delete not permitted. Check Supabase permissions."
        );
    }

    const mediaPath = rows[0].data?.mediaPath;

    if (mediaPath) {
        const removal = await pvdb.storage
            .from("pv")
            .remove([mediaPath]);

        if (removal.error) {
            console.error(
                "Database row deleted, but media cleanup failed:",
                removal.error
            );
        }

        pvBlobs.delete(mediaPath);
    }

    return true;
}

// ============================================
// COMPLAINTS
// ============================================

async function saveComplaint(complaint) {
    const {
        mediaBlob,
        id,
        ...data
    } = complaint;

    if (mediaBlob) {
        const sessionData = pvCheck(
            await pvdb.auth.getSession()
        );

        const user = sessionData.session?.user;

        if (!user) {
            throw new Error("Please log in.");
        }

        const extension =
            (mediaBlob.name || "file").split(".").pop();

        data.mediaPath =
            user.id + "/" + Date.now() + "." + extension;

        pvCheck(
            await pvdb.storage
                .from("pv")
                .upload(data.mediaPath, mediaBlob, {
                    contentType: mediaBlob.type
                })
        );
    }

    return pvAdd("complaint", data);
}

var getAllComplaints = () => pvList("complaint");

var getComplaintById = async (id) => {
    return (await pvList("complaint")).find(
        complaint => Number(complaint.id) === Number(id)
    ) || null;
};

async function updateComplaint(complaint) {
    const {
        mediaPath,
        mediaType,
        ...rest
    } = complaint;

    return pvUpdate(Number(complaint.id), rest);
}

const deleteComplaint = (id) => {
    return pvDelete(Number(id));
};

// ============================================
// COMPLAINT FEEDBACK AND REPORTS
// ============================================

const pvAppend = async (id, field, item) => {
    pvCheck(
        await pvdb.rpc("pv_append", {
            p_id: Number(id),
            p_field: field,
            p_item: item
        })
    );

    return true;
};

async function saveCitizenFeedback(feedback) {
    return pvAppend(
        feedback.complaintId,
        "citizenFeedback",
        {
            response: feedback.response,
            comment: feedback.comment || "",
            submittedAt: now()
        }
    );
}

async function saveContentReport(report) {
    return pvAppend(
        report.complaintId,
        "contentReports",
        {
            reason: report.reason,
            details: report.details || "",
            submittedAt: now(),
            status: "pending"
        }
    );
}

// UPDATE REPORT STATUS

async function updateContentReportStatus(
    complaintId,
    index,
    status
) {
    const complaint = await getComplaintById(complaintId);

    if (!complaint) {
        throw new Error("Complaint not found.");
    }

    const reports = [...(complaint.contentReports || [])];

    if (
        !["Reviewed", "Dismissed"].includes(status) ||
        !reports[index]
    ) {
        throw new Error("Invalid report.");
    }

    reports[index] = {
        ...reports[index],
        status,
        reviewedAt: now()
    };

    return pvUpdate(Number(complaintId), {
        contentReports: reports
    });
}

// DELETE A SINGLE CONTENT REPORT

async function deleteContentReport(complaintId, index) {
    const complaint = await getComplaintById(complaintId);

    if (!complaint) {
        throw new Error("Complaint not found.");
    }

    const reports = [...(complaint.contentReports || [])];

    if (
        !Number.isInteger(Number(index)) ||
        Number(index) < 0 ||
        Number(index) >= reports.length
    ) {
        throw new Error("Content report not found.");
    }

    reports.splice(Number(index), 1);

    return pvUpdate(Number(complaintId), {
        contentReports: reports
    });
}

// ============================================
// MUNICIPAL PROJECTS
// ============================================

async function addMunicipalProject(project) {
    return pvAdd("project", {
        ...project,
        createdAt: now(),
        updatedAt: now()
    });
}

var getAllMunicipalProjects = () => pvList("project");

async function updateMunicipalProject(project) {
    const {
        createdAt,
        ...rest
    } = project;

    return pvUpdate(Number(project.id), {
        ...rest,
        updatedAt: now()
    });
}

const deleteMunicipalProject = (id) => {
    return pvDelete(Number(id));
};

// ============================================
// PRIORITY POLL - VOTES
// ============================================
async function addPriorityPollVotes(votes) {
    if (!Array.isArray(votes) || votes.length === 0) {
        return true;
    }

    const pollStatus = await getPriorityPollStatus();

    if (pollStatus.isOpen === false) {
        throw new Error("The priority poll is currently closed.");
    }
    const rows = votes.map(vote => {
        const rating = Number(vote.rating);

        if (
            !Number.isFinite(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            throw new Error("Poll ratings must be between 1 and 5.");
        }

        return {
            kind: "vote",
            data: {
                projectId: String(vote.projectId),
                projectTitle: vote.projectTitle || "",
                projectWard: vote.projectWard || "",
                rating,
                submittedAt: vote.submittedAt || now()
            }
        };
    });

    pvCheck(
        await pvdb
            .from("pv")
            .insert(rows)
    );

    return true;
}

var getAllPriorityPollVotes = () => pvList("vote");

// ============================================
// PRIORITY POLL - OPEN / CLOSE STATUS
// ============================================

// The poll is OPEN by default if no setting exists.

async function getPriorityPollStatus() {
    const settings = await pvList("setting");

    const pollSetting = settings.find(
        setting => setting.key === "priorityPoll"
    );

    if (!pollSetting) {
        return {
            key: "priorityPoll",
            isOpen: true
        };
    }

    return pollSetting;
}

// Explicitly save OPEN or CLOSED status.

async function setPriorityPollStatus(isOpen) {
    const settings = await pvList("setting");

    const existing = settings.find(
        setting => setting.key === "priorityPoll"
    );

    const data = {
        key: "priorityPoll",
        isOpen: Boolean(isOpen),
        updatedAt: now()
    };

    if (existing) {
        return pvUpdate(existing.id, data);
    }

    await pvAdd("setting", data);

    return true;
}

// SEPARATE OPEN AND CLOSE FUNCTIONS

const openPriorityPoll = () => {
    return setPriorityPollStatus(true);
};

const closePriorityPoll = () => {
    return setPriorityPollStatus(false);
};

// ============================================
// PRIORITY POLL - DELETE PROJECT RATINGS
// ============================================

async function deletePriorityPollVotesForProject(projectId) {
    const votes = await pvList("vote");

    const matchingVotes = votes.filter(
        vote => String(vote.projectId) === String(projectId)
    );

    for (const vote of matchingVotes) {
        await pvDelete(vote.id);
    }

    return true;
}

// ============================================
// SUGGESTIONS
// ============================================

async function addSuggestion(suggestion) {
    return pvAdd("suggestion", {
        ...suggestion,
        status: "pending",
        adminRemarks: "",
        submittedAt: now(),
        updatedAt: now()
    });
}

var getAllSuggestions = () => pvList("suggestion");

async function updateSuggestion(suggestion) {
    return pvUpdate(Number(suggestion.id), {
        ...suggestion,
        updatedAt: now()
    });
}

const deleteSuggestion = (id) => {
    return pvDelete(Number(id));
};

// ============================================
// END OF PUBLIC VOICE STORAGE
// ============================================
