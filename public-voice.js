
// ======================================
// NAGARIK ONE - PUBLIC VOICE
// ======================================

document.addEventListener("DOMContentLoaded", function () {

    // ======================================
    // PHOTO AND VIDEO PREVIEW
    // ======================================

    const complaintMedia = document.getElementById("complaintMedia");
    const mediaPreview = document.getElementById("mediaPreview");

    let previewURL = null;

    if (complaintMedia && mediaPreview) {

        complaintMedia.addEventListener("change", function () {

            if (previewURL) {
                URL.revokeObjectURL(previewURL);
                previewURL = null;
            }

            mediaPreview.innerHTML = "";
            mediaPreview.style.display = "none";

            const file = this.files[0];

            if (!file) return;

            if (
                !file.type.startsWith("image/") &&
                !file.type.startsWith("video/")
            ) {
                alert("Please select an image or video.");
                this.value = "";
                return;
            }

            previewURL = URL.createObjectURL(file);

            if (file.type.startsWith("image/")) {

                const image = document.createElement("img");
                image.src = previewURL;
                image.alt = "Selected complaint image";

                mediaPreview.appendChild(image);

            } else {

                const video = document.createElement("video");
                video.src = previewURL;
                video.controls = true;
                video.preload = "metadata";

                mediaPreview.appendChild(video);
            }

            mediaPreview.style.display = "block";
        });

        const complaintMediaForm = complaintMedia.closest("form");

        if (complaintMediaForm) {

            complaintMediaForm.addEventListener("reset", function () {

                if (previewURL) {
                    URL.revokeObjectURL(previewURL);
                    previewURL = null;
                }

                mediaPreview.innerHTML = "";
                mediaPreview.style.display = "none";
            });
        }
    }

    // ======================================
    // COMPLAINT FORM
    // ======================================

    const complaintForm = document.getElementById("complaintForm");

    if (complaintForm) {

        complaintForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const ward = document.getElementById("complaintWard").value;
            const title = document.getElementById("complaintTitle").value.trim();
            const description = document.getElementById("complaintDescription").value.trim();

            const mediaInput = document.getElementById("complaintMedia");
            const mediaFile = mediaInput.files[0];

            if (!ward || !title || !description || !mediaFile) {
                alert("Please complete every field, including the photo or video upload.");
                return;
            }

            if (
                !mediaFile.type.startsWith("image/") &&
                !mediaFile.type.startsWith("video/")
            ) {
                alert("Please select a valid image or video.");
                return;
            }

            const complaint = {
                ward: ward,
                title: title,
                description: description,
                mediaBlob: mediaFile,
                mediaType: mediaFile.type,
                status: "pending",
                workStatus: "Submitted",
                submittedAt: new Date().toISOString()
            };

            try {

                await saveComplaint(complaint);

                alert(
                    "Your complaint has been submitted successfully!\n\n" +
                    "Status: Waiting for Admin Review"
                );

                complaintForm.reset();

            } catch (error) {

                console.error("Complaint storage error:", error);

                alert(
                    "Your complaint could not be saved. Please try again."
                );
            }
        });
    }

    // ======================================
    // SUGGESTION FORM
    // ======================================

    const suggestionForm = document.getElementById("suggestionForm");

    if (suggestionForm) {

        suggestionForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const ward = document.getElementById("suggestionWard").value;
            const title = document.getElementById("suggestionTitle").value.trim();
            const description = document.getElementById("suggestionDescription").value.trim();

            if (!ward || !title || !description) {
                alert("Please complete all required fields.");
                return;
            }

            try {

                await addSuggestion({
                    ward: ward,
                    title: title,
                    description: description
                });

                alert(
                    "Your suggestion has been submitted successfully!\n\n" +
                    "Status: Waiting for Admin Review"
                );

                suggestionForm.reset();

            } catch (error) {

                console.error("Suggestion submission failed:", error);

                alert("Unable to submit your suggestion. Please try again.");
            }
        });
    }

    // ======================================
    // PUBLIC VOICE ELEMENTS
    // ======================================

    const complaintFeed = document.getElementById("complaintFeed");
    const reportedWorkList = document.getElementById("reportedWorkList");
    const citizenReviewList = document.getElementById("citizenReviewList");
    const municipalProjectList = document.getElementById("municipalProjectList");
    const approvedSuggestionList = document.getElementById("approvedSuggestionList");

    // ======================================
    // FORMAT PROJECT DATE
    // ======================================

    function formatProjectDate(dateValue) {

        if (!dateValue) {
            return "Not specified";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Not specified";
        }

        return date.toLocaleDateString();
    }

    // ======================================
    // DISPLAY MUNICIPAL PROJECTS
    // ======================================

    async function displayMunicipalProjects() {

        if (!municipalProjectList) return;

        try {

            const projects = await getAllMunicipalProjects();

            municipalProjectList.innerHTML = "";

            if (!Array.isArray(projects) || projects.length === 0) {

                const emptyMessage = document.createElement("p");

                emptyMessage.className = "empty-message";

                emptyMessage.textContent =
                    "No municipal projects have been added by the administrator yet.";

                municipalProjectList.appendChild(emptyMessage);

                return;
            }

            projects.forEach(function (project) {

                const card = document.createElement("div");
                card.className = "municipal-project-card";

                const title = document.createElement("h4");
                title.textContent = project.title || "Untitled Project";

                card.appendChild(title);

                const category = document.createElement("p");

                category.textContent =
                    "Category: " + (project.category || "Not specified");

                card.appendChild(category);

                const ward = document.createElement("p");

                ward.textContent =
                    "Ward: " + (project.ward || "Not specified");

                card.appendChild(ward);

                const location = document.createElement("p");

                location.textContent =
                    "Location: " + (project.location || "Not specified");

                card.appendChild(location);

                const description = document.createElement("p");

                description.textContent =
                    project.description || "No description provided.";

                card.appendChild(description);

                // BUDGET

                const budget = document.createElement("p");
                const budgetValue = Number(project.budget);

                budget.textContent =
                    "Estimated Budget: " +
                    (
                        project.budget !== undefined &&
                        project.budget !== null &&
                        project.budget !== "" &&
                        Number.isFinite(budgetValue)
                            ? "NPR " + budgetValue.toLocaleString("en-IN")
                            : "Not specified"
                    );

                card.appendChild(budget);

                // STATUS

                const status = document.createElement("p");
                status.className = "project-status";

                status.textContent =
                    "Status: " + (project.status || "Planned");

                card.appendChild(status);

                // PROGRESS

                const progressValue = Number(project.progress);

                const safeProgress = Number.isFinite(progressValue)
                    ? Math.min(100, Math.max(0, progressValue))
                    : 0;

                const progressLabel = document.createElement("p");

                progressLabel.textContent =
                    "Project Progress: " + safeProgress + "%";

                card.appendChild(progressLabel);

                const progressTrack = document.createElement("div");
                progressTrack.className = "project-progress-track";

                const progressBar = document.createElement("div");
                progressBar.className = "project-progress-fill";
                progressBar.style.width = safeProgress + "%";

                progressTrack.appendChild(progressBar);

                card.appendChild(progressTrack);

                // DATES

                const startDate = document.createElement("p");

                startDate.textContent =
                    "Planned Start: " + formatProjectDate(project.startDate);

                card.appendChild(startDate);

                const endDate = document.createElement("p");

                endDate.textContent =
                    "Planned Completion: " + formatProjectDate(project.endDate);

                card.appendChild(endDate);

                // OPTIONAL IMAGE

                const imageValue = project.imageUrl || project.image;

                if (imageValue) {

                    try {

                        const imageURL = new URL(
                            imageValue,
                            window.location.href
                        );

                        if (
                            imageURL.protocol === "http:" ||
                            imageURL.protocol === "https:"
                        ) {

                            const image = document.createElement("img");

                            image.src = imageURL.href;

                            image.alt =
                                "Municipal project: " +
                                (project.title || "Project");

                            image.className = "municipal-project-image";
                            image.loading = "lazy";

                            card.appendChild(image);
                        }

                    } catch (error) {

                        console.warn("Invalid project image URL:", error);
                    }
                }

                const notice = document.createElement("small");

                notice.className = "project-readonly-notice";

                notice.textContent =
                    "Project information published by the administrator.";

                card.appendChild(notice);

                municipalProjectList.appendChild(card);
            });

        } catch (error) {

            console.error("Could not load municipal projects:", error);

            municipalProjectList.textContent =
                "Unable to load municipal projects. Please refresh the page.";
        }
    }

    // ======================================
    // CITIZEN PRIORITY POLL
    // ======================================

    const pollProjects = document.getElementById("pollProjects");
    const submitPollButton = document.getElementById("submitPoll");
    const pollMessage = document.getElementById("pollMessage");

    const POLL_STORAGE_KEY = "nagarikOnePriorityPoll_v1";
    const POLL_VOTED_KEY = "nagarikOnePriorityPollVoted";
    const POLL_MIGRATED_KEY = "nagarikOnePriorityPollMigrated_v1";

    let currentPollProjects = [];
    let pollSubmissionInProgress = false;
    let pollRenderingInProgress = false;

    // --------------------------------------
    // CHECK POLL STATUS
    // --------------------------------------

    function isPollOpen(status) {

        if (typeof status === "boolean") {
            return status;
        }

        if (
            status &&
            typeof status === "object" &&
            Object.prototype.hasOwnProperty.call(status, "isOpen")
        ) {
            return status.isOpen !== false;
        }

        return true;
    }

    // --------------------------------------
    // MIGRATE OLD LOCALSTORAGE RATINGS
    // --------------------------------------

    async function migrateOldPollVotes(projects) {

        if (localStorage.getItem(POLL_MIGRATED_KEY) === "true") {
            return;
        }

        try {

            const oldVotes = JSON.parse(
                localStorage.getItem(POLL_STORAGE_KEY) || "[]"
            );

            if (!Array.isArray(oldVotes) || oldVotes.length === 0) {

                localStorage.setItem(POLL_MIGRATED_KEY, "true");

                return;
            }

            const migratedVotes = oldVotes
                .filter(function (vote) {

                    const rating = Number(vote.rating);

                    return (
                        vote.projectId !== undefined &&
                        Number.isFinite(rating) &&
                        rating >= 1 &&
                        rating <= 5
                    );
                })
                .map(function (vote) {

                    const project = projects.find(function (item) {

                        return String(item.id) === String(vote.projectId);
                    });

                    return {

                        projectId: String(vote.projectId),

                        projectTitle: project
                            ? project.title || ""
                            : vote.projectTitle || "",

                        projectWard: project
                            ? project.ward || ""
                            : vote.projectWard || "",

                        rating: Number(vote.rating),

                        submittedAt: vote.submittedAt ||
                            new Date().toISOString()
                    };
                });

            if (migratedVotes.length > 0) {
                await addPriorityPollVotes(migratedVotes);
            }

            localStorage.setItem(POLL_MIGRATED_KEY, "true");

        } catch (error) {

            console.error("Old poll vote migration error:", error);
        }
    }

    // --------------------------------------
    // DISPLAY PRIORITY POLL
    // --------------------------------------

    async function displayPriorityPoll() {

        if (!pollProjects || pollRenderingInProgress) return;

        pollRenderingInProgress = true;

        try {

            pollProjects.innerHTML = "";

            const projects = await getAllMunicipalProjects();

            currentPollProjects = Array.isArray(projects)
                ? projects
                : [];

            if (currentPollProjects.length === 0) {

                pollProjects.textContent =
                    "No municipal projects are available for voting yet.";

                if (submitPollButton) {
                    submitPollButton.disabled = true;
                }

                if (pollMessage) {

                    pollMessage.textContent =
                        "The administrator must add municipal projects before voting can begin.";
                }

                return;
            }

            // MIGRATE OLD RATINGS

            await migrateOldPollVotes(currentPollProjects);

            // GET SAVED RATINGS

            const savedVotes = await getAllPriorityPollVotes();

            const validVotes = Array.isArray(savedVotes)
                ? savedVotes
                : [];

            // GET POLL STATUS

            const pollStatus = await getPriorityPollStatus();
            const pollIsOpen = isPollOpen(pollStatus);

            const alreadyVoted =
                localStorage.getItem(POLL_VOTED_KEY) === "true";

            // DISPLAY PROJECTS

            currentPollProjects.forEach(function (project) {

                if (project.id === undefined || project.id === null) {

                    console.warn(
                        "Project has no ID and cannot be rated:",
                        project
                    );

                    return;
                }

                const projectId = String(project.id);

                const card = document.createElement("div");
                card.className = "poll-project-card";

                const title = document.createElement("h4");

                title.textContent =
                    project.title || "Untitled Project";

                const details = document.createElement("p");

                details.textContent =
                    "Ward " + (project.ward || "Not specified") +
                    " | " + (project.category || "General");

                const ratingLabel = document.createElement("label");

                ratingLabel.textContent = "Your priority rating:";

                const ratingSelect = document.createElement("select");

                ratingSelect.className = "poll-rating-select";
                ratingSelect.dataset.projectId = projectId;

                const options = [
                    ["", "Select a rating"],
                    ["1", "1 - Low Priority"],
                    ["2", "2 - Moderate Priority"],
                    ["3", "3 - Important"],
                    ["4", "4 - High Priority"],
                    ["5", "5 - Very High Priority"]
                ];

                options.forEach(function (optionData) {

                    const option = document.createElement("option");

                    option.value = optionData[0];
                    option.textContent = optionData[1];

                    ratingSelect.appendChild(option);
                });

                ratingSelect.disabled = alreadyVoted || !pollIsOpen;

                // GET RATINGS FOR THIS PROJECT

                const projectVotes = validVotes.filter(function (vote) {

                    return String(vote.projectId) === projectId;
                });

                const totalVotes = projectVotes.length;

                const averageRating = totalVotes > 0
                    ? (
                        projectVotes.reduce(function (sum, vote) {

                            return sum + Number(vote.rating);

                        }, 0) / totalVotes
                    ).toFixed(1)
                    : "No ratings";

                const result = document.createElement("p");

                result.className = "poll-result";

                result.textContent =
                    "Community Average: " + averageRating +
                    " | Total Ratings: " + totalVotes;

                card.appendChild(title);
                card.appendChild(details);
                card.appendChild(ratingLabel);
                card.appendChild(ratingSelect);
                card.appendChild(result);

                pollProjects.appendChild(card);
            });

            // UPDATE SUBMIT BUTTON

            if (submitPollButton) {

                if (!pollIsOpen) {

                    submitPollButton.disabled = true;
                    submitPollButton.textContent = "Poll Closed";

                } else if (alreadyVoted) {

                    submitPollButton.disabled = true;

                    submitPollButton.textContent =
                        "Rating Already Submitted";

                } else {

                    submitPollButton.disabled = false;

                    submitPollButton.textContent =
                        "Submit My Ratings";
                }
            }

            // UPDATE MESSAGE

            if (pollMessage) {

                if (!pollIsOpen) {

                    pollMessage.textContent =
                        "The priority poll is currently closed.";

                } else if (alreadyVoted) {

                    pollMessage.textContent =
                        "A rating submission has already been made from this browser.";

                } else {

                    pollMessage.textContent =
                        "Rate the projects and submit your ratings.";
                }
            }

        } catch (error) {

            console.error("Priority poll loading error:", error);

            pollProjects.textContent =
                "Unable to load the priority poll. Please refresh the page.";

            if (submitPollButton) {
                submitPollButton.disabled = true;
            }

            if (pollMessage) {

                pollMessage.textContent =
                    "There was a problem loading the poll.";
            }

        } finally {

            pollRenderingInProgress = false;
        }
    }

    // --------------------------------------
    // SUBMIT PRIORITY RATINGS
    // --------------------------------------

    if (submitPollButton) {

        submitPollButton.addEventListener("click", async function () {

            if (pollSubmissionInProgress) return;

            try {

                if (localStorage.getItem(POLL_VOTED_KEY) === "true") {

                    alert(
                        "A rating has already been submitted from this browser."
                    );

                    await displayPriorityPoll();

                    return;
                }

                // CHECK POLL STATUS

                const pollStatus = await getPriorityPollStatus();

                if (!isPollOpen(pollStatus)) {

                    alert("The priority poll is currently closed.");

                    await displayPriorityPoll();

                    return;
                }

                // GET ALL RATING INPUTS

                const ratingSelects = document.querySelectorAll(
                    "#pollProjects .poll-rating-select"
                );

                if (ratingSelects.length === 0) {

                    alert("There are no projects available for voting.");

                    return;
                }

                const votes = [];

                // REQUIRE A RATING FOR EVERY PROJECT

                for (const select of ratingSelects) {

                    if (!select.value) {

                        alert(
                            "Please rate every project before submitting."
                        );

                        return;
                    }

                    const projectId = String(select.dataset.projectId);

                    const project = currentPollProjects.find(function (item) {

                        return String(item.id) === projectId;
                    });

                    if (!project) {

                        throw new Error(
                            "Could not identify a project for a submitted rating."
                        );
                    }

                    const rating = Number(select.value);

                    if (
                        !Number.isInteger(rating) ||
                        rating < 1 ||
                        rating > 5
                    ) {

                        alert("Please select a valid rating.");

                        return;
                    }

                    votes.push({

                        projectId: projectId,

                        projectTitle: project.title || "",

                        projectWard: project.ward || "",

                        rating: rating,

                        submittedAt: new Date().toISOString()
                    });
                }

                if (votes.length === 0) {

                    alert("There are no ratings to submit.");

                    return;
                }

                // PREVENT DUPLICATE CLICKS

                pollSubmissionInProgress = true;

                submitPollButton.disabled = true;
                submitPollButton.textContent = "Submitting...";

                // SAVE RATINGS TO INDEXEDDB

                await addPriorityPollVotes(votes);

                // MARK THIS BROWSER AS VOTED

                localStorage.setItem(POLL_VOTED_KEY, "true");

                if (pollMessage) {

                    pollMessage.textContent =
                        "Your ratings have been submitted successfully.";
                }

                alert("Your ratings have been submitted successfully!");

                // REFRESH POLL RESULTS

                await displayPriorityPoll();

            } catch (error) {

                console.error("Priority poll submission error:", error);

                alert(
                    "Unable to submit your ratings. Please try again."
                );

                if (submitPollButton) {

                    submitPollButton.disabled = false;

                    submitPollButton.textContent =
                        "Submit My Ratings";
                }

            } finally {

                pollSubmissionInProgress = false;
            }
        });
    }

    // ======================================
    // DISPLAY CITIZEN-REPORTED WORK
    // ======================================

    async function displayReportedWork() {

        if (!reportedWorkList) return;

        try {

            const allComplaints = await getAllComplaints();

            const approvedComplaints = allComplaints.filter(
                complaint => complaint.status === "approved"
            );

            reportedWorkList.innerHTML = "";

            if (approvedComplaints.length === 0) {

                const emptyMessage = document.createElement("p");

                emptyMessage.className = "empty-message";

                emptyMessage.textContent =
                    "No reported work updates available yet.";

                reportedWorkList.appendChild(emptyMessage);

                return;
            }

            approvedComplaints.forEach(function (complaint) {

                const card = document.createElement("div");
                card.className = "reported-work-card";

                const title = document.createElement("h4");

                title.textContent =
                    complaint.title || "Untitled Report";

                const ward = document.createElement("p");

                ward.textContent =
                    "Ward: " + (complaint.ward || "Not specified");

                const description = document.createElement("p");

                description.textContent =
                    complaint.description || "";

                const status = complaint.workStatus || "Submitted";

                const statusText = document.createElement("p");

                statusText.className = "work-current-status";

                statusText.textContent =
                    "Work Status: " + status;

                const progress = document.createElement("div");

                progress.className = "work-progress-track";

                const progressBar = document.createElement("div");

                progressBar.className = "work-progress-fill";

                const statusSteps = [
                    "Submitted",
                    "Under Review",
                    "In Progress",
                    "Completed",
                    "Citizen Review"
                ];

                const statusIndex = statusSteps.indexOf(status);

                const progressPercent =
                    statusIndex >= 0
                        ? ((statusIndex + 1) / 5) * 100
                        : 20;

                progressBar.style.width = progressPercent + "%";

                progress.appendChild(progressBar);

                card.appendChild(title);
                card.appendChild(ward);
                card.appendChild(description);
                card.appendChild(statusText);
                card.appendChild(progress);

                reportedWorkList.appendChild(card);
            });

        } catch (error) {

            console.error("Could not load reported work:", error);

            reportedWorkList.textContent =
                "Unable to load work progress updates.";
        }
    }

    // ======================================
    // DISPLAY SAVED CITIZEN FEEDBACK
    // ======================================

    function displayFeedbackHistory(complaint, card) {

        const feedbackHistory = document.createElement("div");

        feedbackHistory.className = "citizen-feedback-history";

        const historyTitle = document.createElement("h5");

        historyTitle.textContent =
            "Submitted Citizen Feedback";

        feedbackHistory.appendChild(historyTitle);

        const feedbackEntries = Array.isArray(complaint.citizenFeedback)
            ? complaint.citizenFeedback
            : [];

        if (feedbackEntries.length === 0) {

            const emptyMessage = document.createElement("p");

            emptyMessage.textContent =
                "No citizen feedback submitted yet.";

            feedbackHistory.appendChild(emptyMessage);

        } else {

            feedbackEntries.forEach(function (feedback) {

                const feedbackItem = document.createElement("div");

                feedbackItem.className = "citizen-feedback-item";

                const responseText = document.createElement("p");

                responseText.textContent =
                    "Response: " + (feedback.response || "Not specified");

                feedbackItem.appendChild(responseText);

                if (feedback.comment) {

                    const commentText = document.createElement("p");

                    commentText.textContent =
                        "Comment: " + feedback.comment;

                    feedbackItem.appendChild(commentText);
                }

                const dateText = document.createElement("small");

                const date = new Date(feedback.submittedAt);

                dateText.textContent =
                    "Submitted: " +
                    (
                        Number.isNaN(date.getTime())
                            ? "Date unavailable"
                            : date.toLocaleString()
                    );

                feedbackItem.appendChild(dateText);

                feedbackHistory.appendChild(feedbackItem);
            });
        }

        card.appendChild(feedbackHistory);
    }

    // ======================================
    // DISPLAY CITIZEN REVIEW ITEMS
    // ======================================

    async function displayCitizenReviews() {

        if (!citizenReviewList) return;

        try {

            const allComplaints = await getAllComplaints();

    const reviewComplaints = allComplaints.filter(
    complaint =>
        complaint.status === "approved" &&
        (
            complaint.workStatus === "Completed" ||
            complaint.workStatus === "Citizen Review"
        )
);     citizenReviewList.innerHTML = "";

            if (reviewComplaints.length === 0) {

                const emptyMessage = document.createElement("p");

                emptyMessage.className = "empty-message";

                emptyMessage.textContent =
                    "No completed work is awaiting citizen review.";

                citizenReviewList.appendChild(emptyMessage);

                return;
            }

            reviewComplaints.forEach(function (complaint) {

                const card = document.createElement("div");

                card.className = "citizen-review-card";

                const title = document.createElement("h5");

                title.textContent =
                    complaint.title || "Untitled Report";

                const ward = document.createElement("p");

                ward.textContent =
                    "Ward: " + (complaint.ward || "Not specified");

                const description = document.createElement("p");

                description.textContent =
                    complaint.description || "";

                const message = document.createElement("p");

                message.textContent =
                    "This reported work has been marked for citizen review. " +
                    "Please check whether the issue has been resolved.";

                card.appendChild(title);
                card.appendChild(ward);
                card.appendChild(description);
                card.appendChild(message);

                // CITIZEN FEEDBACK FORM

                const feedbackForm = document.createElement("form");

                feedbackForm.className = "citizen-feedback-form";

                const feedbackLabel = document.createElement("label");

                feedbackLabel.textContent =
                    "Was this issue resolved?";

                const feedbackSelect = document.createElement("select");

                feedbackSelect.required = true;

                const placeholderOption = document.createElement("option");

                placeholderOption.value = "";

                placeholderOption.textContent =
                    "Choose your response";

                const resolvedOption = document.createElement("option");

                resolvedOption.value = "Resolved";

                resolvedOption.textContent =
                    "Issue Resolved";

                const notResolvedOption = document.createElement("option");

                notResolvedOption.value = "Not Resolved";

                notResolvedOption.textContent =
                    "Issue Not Resolved";

                feedbackSelect.appendChild(placeholderOption);
                feedbackSelect.appendChild(resolvedOption);
                feedbackSelect.appendChild(notResolvedOption);

                const commentLabel = document.createElement("label");

                commentLabel.textContent =
                    "Additional comments (optional)";

                const commentInput = document.createElement("textarea");

                commentInput.placeholder =
                    "Share your feedback...";

                commentInput.rows = 3;

                const submitButton = document.createElement("button");

                submitButton.type = "submit";

                submitButton.textContent =
                    "Submit Feedback";

                feedbackForm.appendChild(feedbackLabel);
                feedbackForm.appendChild(feedbackSelect);
                feedbackForm.appendChild(commentLabel);
                feedbackForm.appendChild(commentInput);
                feedbackForm.appendChild(submitButton);

                card.appendChild(feedbackForm);

                // SAVE FEEDBACK TO INDEXEDDB

                feedbackForm.addEventListener(
                    "submit",
                    async function (event) {

                        event.preventDefault();

                        const response = feedbackSelect.value;

                        const comment = commentInput.value.trim();

                        if (!response) {

                            alert(
                                "Please select whether the issue was resolved."
                            );

                            return;
                        }

                        submitButton.disabled = true;

                        try {

                            await saveCitizenFeedback({

                                complaintId: complaint.id,

                                response: response,

                                comment: comment
                            });

                            alert(
                                "Your feedback has been submitted successfully!"
                            );

                            await displayCitizenReviews();

                        } catch (error) {

                            console.error(
                                "Feedback submission error:",
                                error
                            );

                            alert(
                                "Could not submit your feedback. Please try again."
                            );

                            submitButton.disabled = false;
                        }
                    }
                );

                // SHOW PREVIOUSLY SAVED FEEDBACK

                displayFeedbackHistory(complaint, card);

                citizenReviewList.appendChild(card);
            });

        } catch (error) {

            console.error("Could not load citizen reviews:", error);

            citizenReviewList.textContent =
                "Unable to load citizen review items.";
        }
    }

    // ======================================
    // DISPLAY APPROVED COMPLAINT FEED
    // ======================================

    async function displayApprovedComplaints() {

        if (!complaintFeed) return;

        try {

            const allComplaints = await getAllComplaints();

            const approvedComplaints = allComplaints.filter(
                complaint => complaint.status === "approved"
            );

            complaintFeed.innerHTML = "";

            if (approvedComplaints.length === 0) {

                const emptyMessage = document.createElement("p");

                emptyMessage.className = "empty-message";

                emptyMessage.textContent =
                    "No approved reports to display yet.";

                complaintFeed.appendChild(emptyMessage);

                return;
            }

            approvedComplaints.forEach(function (complaint) {

                const card = document.createElement("div");

                card.className = "public-complaint-card";

                const title = document.createElement("h3");

                title.textContent =
                    complaint.title || "Untitled Report";

                const ward = document.createElement("p");

                ward.textContent =
                    "Ward: " + (complaint.ward || "Not specified");

                const description = document.createElement("p");

                description.textContent =
                    complaint.description || "";

                card.appendChild(title);
                card.appendChild(ward);
                card.appendChild(description);

                // REPORT CONTENT BUTTON

                const reportButton = document.createElement("button");

                reportButton.type = "button";

                reportButton.className = "report-content-button";

                reportButton.textContent = "Report Content";

                reportButton.addEventListener(
                    "click",
                    async function () {

                        const reason = await window.sitePrompt(
                            "Why are you reporting this content?\n\n" +
                            "1. Inappropriate content\n" +
                            "2. False or misleading information\n" +
                            "3. Personal information\n" +
                            "4. Other\n\n" +
                            "Enter your reason:"
                        );

                        if (!reason || !reason.trim()) {
                            return;
                        }

                        try {

                            await saveContentReport({

                                complaintId: complaint.id,

                                reason: reason.trim(),

                                details: ""
                            });

                            alert(
                                "Thank you. Your report has been submitted for admin review."
                            );

                        } catch (error) {

                            console.error("Content report error:", error);

                            alert(
                                "Your report could not be submitted. Please try again."
                            );
                        }
                    }
                );

                card.appendChild(reportButton);

                // DISPLAY UPLOADED PHOTO OR VIDEO

                const mediaBlob = complaint.mediaBlob;

                if (mediaBlob instanceof Blob && mediaBlob.size > 0) {

                    const mediaURL = URL.createObjectURL(mediaBlob);

                    const mediaType =
                        complaint.mediaType || mediaBlob.type || "";

                    if (mediaType.startsWith("image/")) {

                        const image = document.createElement("img");

                        image.src = mediaURL;

                        image.alt = "Approved complaint evidence";

                        image.className = "complaint-media";

                        image.onerror = function () {

                            console.error(
                                "Could not display uploaded image:",
                                complaint.id
                            );
                        };

                        card.appendChild(image);

                    } else if (mediaType.startsWith("video/")) {

                        const video = document.createElement("video");

                        video.src = mediaURL;

                        video.controls = true;

                        video.className = "complaint-media";

                        card.appendChild(video);

                    } else {

                        URL.revokeObjectURL(mediaURL);

                        const message = document.createElement("p");

                        message.textContent =
                            "Uploaded media format could not be identified.";

                        card.appendChild(message);
                    }

                } else {

                    console.error(
                        "Uploaded media is missing or invalid:",
                        complaint.id
                    );

                    const message = document.createElement("p");

                    message.textContent =
                        "No valid uploaded media is available.";

                    card.appendChild(message);
                }

                complaintFeed.appendChild(card);
            });

        } catch (error) {

            console.error("Could not load approved complaints:", error);

            complaintFeed.textContent =
                "Unable to load approved reports.";
        }
    }

    // ======================================
    // DISPLAY APPROVED CITIZEN SUGGESTIONS
    // ======================================

    async function displayApprovedSuggestions() {

        if (!approvedSuggestionList) return;

        try {

            if (typeof getAllSuggestions !== "function") {

                throw new Error(
                    "getAllSuggestions() is missing from complaint-storage.js."
                );
            }

            const allSuggestions = await getAllSuggestions();

            if (!Array.isArray(allSuggestions)) {

                throw new Error("Invalid suggestions data.");
            }

            const approvedSuggestions = allSuggestions.filter(
                suggestion => suggestion.status === "approved"
            );

            approvedSuggestionList.innerHTML = "";

            if (approvedSuggestions.length === 0) {

                const emptyMessage = document.createElement("p");

                emptyMessage.className = "empty-message";

                emptyMessage.textContent =
                    "No approved citizen ideas are available yet.";

                approvedSuggestionList.appendChild(emptyMessage);

                return;
            }

            // SHOW NEWEST APPROVED SUGGESTIONS FIRST

            approvedSuggestions.sort(function (a, b) {

                return new Date(b.updatedAt || b.submittedAt || 0) -
                    new Date(a.updatedAt || a.submittedAt || 0);
            });

            approvedSuggestions.forEach(function (suggestion) {

                const card = document.createElement("div");

                card.className = "public-suggestion-card";

                const title = document.createElement("h4");

                title.textContent =
                    suggestion.title || "Untitled Idea";

                const ward = document.createElement("p");

                ward.textContent =
                    "Submitted by a citizen | Ward " +
                    (suggestion.ward || "Not specified");

                const description = document.createElement("p");

                description.textContent =
                    suggestion.description || "No description provided.";

                const status = document.createElement("span");

                status.className = "suggestion-approved-status";

                status.textContent = "Approved Idea";

                card.append(
                    title,
                    ward,
                    description,
                    status
                );

                approvedSuggestionList.appendChild(card);
            });

        } catch (error) {

            console.error(
                "Could not load approved suggestions:",
                error
            );

            approvedSuggestionList.textContent =
                "Unable to load approved suggestions. Please refresh the page.";
        }
    }

    // ======================================
    // INITIALIZE PUBLIC VOICE
    // ======================================

    displayApprovedComplaints();
    displayReportedWork();
    displayCitizenReviews();
    displayMunicipalProjects();
    displayPriorityPoll();
    displayApprovedSuggestions();

    // ======================================
    // RELOAD WHEN VISITOR RETURNS TO PAGE
    // ======================================

    window.addEventListener("focus", function () {

        displayMunicipalProjects();
        displayPriorityPoll();
    });

});
