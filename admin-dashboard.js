
// ======================================
// NAGARIK ONE - ADMIN DASHBOARD
// ======================================

document.addEventListener("DOMContentLoaded", async function () {

    // ======================================
    // COMMON HELPERS
    // ======================================

    async function confirmAction(message) {
        if (typeof window.siteConfirm === "function") {
            return await window.siteConfirm(message);
        }

        return window.confirm(message);
    }

    function showError(message, error) {
        console.error(message, error);
        alert(message + (error?.message ? "\n" + error.message : ""));
    }

    // ======================================
    // COMPLAINT ELEMENTS AND STATE
    // ======================================

    const filterButtons = document.querySelectorAll(".filter-btn");
    const complaintList = document.getElementById("complaintList");
    const complaintSearch = document.getElementById("complaintSearch");

    const pendingCount = document.getElementById("pendingCount");
    const approvedCount = document.getElementById("approvedCount");
    const rejectedCount = document.getElementById("rejectedCount");

    let complaints = [];
    let currentStatus = "pending";
    let searchText = "";
    let mediaURLs = [];

    // ======================================
    // MEDIA URL MANAGEMENT
    // ======================================

    function clearMediaURLs() {
        mediaURLs.forEach(url => URL.revokeObjectURL(url));
        mediaURLs = [];
    }

    // ======================================
    // LOAD COMPLAINTS
    // ======================================

    async function loadComplaints() {
        try {
            complaints = await getAllComplaints();

            updateCounts();
            displayComplaints(currentStatus);

        } catch (error) {
            showError("Could not load complaints:", error);

            if (complaintList) {
                complaintList.textContent =
                    "Unable to load complaints: " + error.message;
            }
        }
    }

    // ======================================
    // UPDATE DASHBOARD COUNTS
    // ======================================

    function updateCounts() {
        if (pendingCount) {
            pendingCount.textContent =
                complaints.filter(c => c.status === "pending").length;
        }

        if (approvedCount) {
            approvedCount.textContent =
                complaints.filter(c => c.status === "approved").length;
        }

        if (rejectedCount) {
            rejectedCount.textContent =
                complaints.filter(c => c.status === "rejected").length;
        }
    }

    // ======================================
    // FORMAT DATE
    // ======================================

    function formatSubmissionDate(value) {
        if (!value) return "Date and time unavailable";

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? "Date and time unavailable"
            : date.toLocaleString();
    }

    // ======================================
    // UPDATE COMPLAINT FIELD
    // ======================================

    async function updateComplaintField(complaintId, field, newValue) {
        const allComplaints = await getAllComplaints();

        const latestComplaint = allComplaints.find(
            item => Number(item.id) === Number(complaintId)
        );

        if (!latestComplaint) {
            throw new Error("Complaint not found.");
        }

        await updateComplaint({
            ...latestComplaint,
            [field]: newValue
        });

        const refreshed = await getAllComplaints();

        const savedComplaint = refreshed.find(
            item => Number(item.id) === Number(complaintId)
        );

        if (!savedComplaint) {
            throw new Error("Updated complaint could not be found.");
        }

        return savedComplaint;
    }

    // ======================================
    // DISPLAY COMPLAINT MEDIA
    // ======================================

    function displayComplaintMedia(complaint, card) {
        const mediaBlob = complaint.mediaBlob;

        if (
            !mediaBlob ||
            typeof mediaBlob.size !== "number" ||
            mediaBlob.size <= 0
        ) {
            const message = document.createElement("p");
            message.textContent = "No valid uploaded media is available.";
            card.appendChild(message);
            return;
        }

        const mediaType = complaint.mediaType || mediaBlob.type || "";
        const mediaURL = URL.createObjectURL(mediaBlob);

        mediaURLs.push(mediaURL);

        if (mediaType.startsWith("image/")) {
            const image = document.createElement("img");

            image.src = mediaURL;
            image.alt = "Complaint evidence";
            image.className = "complaint-media";

            image.onerror = function () {
                image.alt = "Image could not be displayed";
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
            mediaURLs = mediaURLs.filter(url => url !== mediaURL);

            const message = document.createElement("p");
            message.textContent =
                "Uploaded media format could not be identified.";

            card.appendChild(message);
        }
    }

    // ======================================
    // DELETE COMPLAINT
    // ======================================

    async function deleteComplaintFromDashboard(complaint, button) {
        if (!await confirmAction(
            "Are you sure you want to permanently delete this complaint?"
        )) return;

        button.disabled = true;

        try {
            await deleteComplaint(complaint.id);

            await loadComplaints();

            alert("Complaint deleted successfully.");

        } catch (error) {
            showError("Could not delete complaint:", error);
            button.disabled = false;
        }
    }

    // ======================================
    // DISPLAY COMPLAINTS
    // ======================================

    function displayComplaints(status) {
        if (!complaintList) return;

        clearMediaURLs();
        complaintList.innerHTML = "";

        let selectedComplaints = complaints.filter(
            complaint => complaint.status === status
        );

        if (searchText) {
            selectedComplaints = selectedComplaints.filter(complaint => {
                const title = (complaint.title || "").toLowerCase();
                const description =
                    (complaint.description || "").toLowerCase();

                const ward = String(complaint.ward || "").toLowerCase();

                return (
                    title.includes(searchText) ||
                    description.includes(searchText) ||
                    ward.includes(searchText) ||
                    ("ward " + ward).includes(searchText)
                );
            });
        }

        if (selectedComplaints.length === 0) {
            const message = document.createElement("p");

            message.className = "empty-message";
            message.textContent =
                "No matching " + status + " complaints found.";

            complaintList.appendChild(message);
            return;
        }

        selectedComplaints.forEach(complaint => {
            const card = document.createElement("div");
            card.className = "complaint-card";

            const title = document.createElement("h3");
            title.textContent = complaint.title || "Untitled Report";

            const ward = document.createElement("p");
            ward.textContent = "Ward: " + (complaint.ward || "N/A");

            const description = document.createElement("p");
            description.textContent = complaint.description || "";

            const date = document.createElement("p");
            date.textContent =
                "Submitted: " + formatSubmissionDate(complaint.submittedAt);

            const statusText = document.createElement("p");
            statusText.textContent = "Status: " + complaint.status;

            card.append(title, ward, description, date, statusText);

            displayComplaintMedia(complaint, card);

            // WORK PROGRESS CONTROLS

            if (complaint.status === "approved") {
                const label = document.createElement("label");

                label.textContent = "Update Work Progress:";
                label.htmlFor = "work-status-" + complaint.id;

                const select = document.createElement("select");

                select.className = "work-status-select";
                select.id = "work-status-" + complaint.id;

                const workStatuses = [
                    "Submitted",
                    "Under Review",
                    "In Progress",
                    "Completed",
                    "Citizen Review"
                ];

                workStatuses.forEach(workStatus => {
                    const option = document.createElement("option");

                    option.value = workStatus;
                    option.textContent = workStatus;
                    option.selected =
                        (complaint.workStatus || "Submitted") === workStatus;

                    select.appendChild(option);
                });

                const saveButton = document.createElement("button");

                saveButton.type = "button";
                saveButton.textContent = "Save Work Status";
                saveButton.className = "approve-btn";

                saveButton.addEventListener("click", async function () {
                    saveButton.disabled = true;

                    try {
                        await updateComplaintField(
                            complaint.id,
                            "workStatus",
                            select.value
                        );

                        await loadComplaints();

                        alert("Work progress updated successfully.");

                    } catch (error) {
                        showError("Could not update work progress:", error);
                        saveButton.disabled = false;
                    }
                });

                card.append(label, select, saveButton);
            }

            // PENDING COMPLAINT ACTIONS

            if (complaint.status === "pending") {
                const actions = document.createElement("div");
                actions.className = "complaint-actions";

                const approveButton = document.createElement("button");

                approveButton.type = "button";
                approveButton.className = "approve-btn";
                approveButton.textContent = "Approve";

                approveButton.addEventListener("click", function () {
                    changeStatus(complaint, "approved");
                });

                const rejectButton = document.createElement("button");

                rejectButton.type = "button";
                rejectButton.className = "reject-btn";
                rejectButton.textContent = "Reject";

                rejectButton.addEventListener("click", function () {
                    changeStatus(complaint, "rejected");
                });

                const changesButton = document.createElement("button");

                changesButton.type = "button";
                changesButton.className = "changes-btn";
                changesButton.textContent = "Request Changes";

                changesButton.addEventListener("click", function () {
                    alert(
                        "Changes requested. This demo does not yet send a message to the citizen."
                    );
                });

                actions.append(
                    approveButton,
                    rejectButton,
                    changesButton
                );

                card.appendChild(actions);
            }

            // DELETE BUTTON

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";
            deleteButton.textContent = "Delete Complaint";
            deleteButton.className = "delete-project-btn";

            deleteButton.addEventListener("click", function () {
                deleteComplaintFromDashboard(complaint, deleteButton);
            });

            card.appendChild(deleteButton);
            complaintList.appendChild(card);
        });
    }

    // ======================================
    // CHANGE COMPLAINT STATUS
    // ======================================

    async function changeStatus(complaint, newStatus) {
        try {
            await updateComplaintField(
                complaint.id,
                "status",
                newStatus
            );

            await loadComplaints();

            alert("Complaint status updated to " + newStatus + ".");

        } catch (error) {
            showError("Could not update the complaint:", error);
        }
    }

    // ======================================
    // COMPLAINT SEARCH
    // ======================================

    if (complaintSearch) {
        complaintSearch.addEventListener("input", function () {
            searchText = this.value.trim().toLowerCase();
            displayComplaints(currentStatus);
        });
    }

    // ======================================
    // COMPLAINT FILTER BUTTONS
    // ======================================

    filterButtons.forEach(button => {
        button.addEventListener("click", function () {
            filterButtons.forEach(btn => btn.classList.remove("active"));

            this.classList.add("active");
            currentStatus = this.dataset.status;

            displayComplaints(currentStatus);
        });
    });

    // ======================================
    // CONTENT REPORT MANAGEMENT
    // ======================================

    async function displayContentReports() {
        const reportList =
            document.getElementById("contentReportList");

        if (!reportList) return;

        try {
            const allComplaints = await getAllComplaints();

            reportList.innerHTML = "";

            let totalReports = 0;

            allComplaints.forEach(complaint => {
                const reports = complaint.contentReports || [];

                reports.forEach((report, index) => {
                    totalReports++;

                    const card = document.createElement("div");
                    card.className = "content-report-card";

                    const title = document.createElement("h4");
                    title.textContent =
                        complaint.title || "Untitled Complaint";

                    const reason = document.createElement("p");
                    reason.textContent =
                        "Reason: " + (report.reason || "Not specified");

                    const details = document.createElement("p");
                    details.textContent =
                        "Additional Details: " +
                        (report.details || "None provided");

                    const status = document.createElement("p");
                    status.textContent =
                        "Report Status: " + (report.status || "Pending");

                    const date = document.createElement("small");
                    const submittedDate = new Date(report.submittedAt);

                    date.textContent =
                        "Submitted: " +
                        (
                            Number.isNaN(submittedDate.getTime())
                                ? "Date unavailable"
                                : submittedDate.toLocaleString()
                        );

                    card.append(title, reason, details, status, date);

                    // CASE-INSENSITIVE STATUS CHECK

                    const isPending =
                        String(report.status || "pending").toLowerCase() ===
                        "pending";

                    if (isPending) {
                        const actions = document.createElement("div");

                        actions.className = "content-report-actions";

                        const reviewedButton =
                            document.createElement("button");

                        reviewedButton.type = "button";
                        reviewedButton.textContent = "Mark as Reviewed";

                        reviewedButton.addEventListener(
                            "click",
                            async function () {
                                if (!await confirmAction(
                                    "Mark this report as reviewed?"
                                )) return;

                                reviewedButton.disabled = true;

                                try {
                                    await updateContentReportStatus(
                                        complaint.id,
                                        index,
                                        "Reviewed"
                                    );

                                    await displayContentReports();

                                } catch (error) {
                                    showError(
                                        "Could not update the report:",
                                        error
                                    );

                                    reviewedButton.disabled = false;
                                }
                            }
                        );

                        const dismissButton =
                            document.createElement("button");

                        dismissButton.type = "button";
                        dismissButton.textContent = "Dismiss Report";

                        dismissButton.addEventListener(
                            "click",
                            async function () {
                                if (!await confirmAction(
                                    "Are you sure you want to dismiss this report?"
                                )) return;

                                dismissButton.disabled = true;

                                try {
                                    await updateContentReportStatus(
                                        complaint.id,
                                        index,
                                        "Dismissed"
                                    );

                                    await displayContentReports();

                                } catch (error) {
                                    showError(
                                        "Could not dismiss the report:",
                                        error
                                    );

                                    dismissButton.disabled = false;
                                }
                            }
                        );

                        actions.append(reviewedButton, dismissButton);
                        card.appendChild(actions);
                    }

                    // DELETE REPORT

                    const deleteReportButton =
                        document.createElement("button");

                    deleteReportButton.type = "button";
                    deleteReportButton.textContent = "Delete Report";
                    deleteReportButton.className = "delete-project-btn";

                    deleteReportButton.addEventListener(
                        "click",
                        async function () {
                            if (!await confirmAction(
                                "Permanently delete this content report?"
                            )) return;

                            deleteReportButton.disabled = true;

                            try {
                                await deleteContentReport(
                                    complaint.id,
                                    index
                                );

                                await displayContentReports();

                            } catch (error) {
                                showError(
                                    "Could not delete the report:",
                                    error
                                );

                                deleteReportButton.disabled = false;
                            }
                        }
                    );

                    card.appendChild(deleteReportButton);
                    reportList.appendChild(card);
                });
            });

            if (totalReports === 0) {
                reportList.textContent =
                    "No content reports have been submitted.";
            }

        } catch (error) {
            showError("Could not load content reports:", error);

            reportList.textContent =
                "Unable to load content reports: " + error.message;
        }
    }

    // ======================================
    // MUNICIPAL PROJECT MANAGEMENT
    // ======================================

    const projectForm = document.getElementById("projectForm");
    const projectIdInput = document.getElementById("projectId");
    const projectTitleInput = document.getElementById("projectTitle");
    const projectWardInput = document.getElementById("projectWard");
    const projectCategoryInput =
        document.getElementById("projectCategory");

    const projectLocationInput =
        document.getElementById("projectLocation");

    const projectBudgetInput =
        document.getElementById("projectBudget");

    const projectStatusInput =
        document.getElementById("projectStatus");

    const projectProgressInput =
        document.getElementById("projectProgress");

    const projectStartDateInput =
        document.getElementById("projectStartDate");

    const projectEndDateInput =
        document.getElementById("projectEndDate");

    const projectImageInput =
        document.getElementById("projectImage");

    const projectDescriptionInput =
        document.getElementById("projectDescription");

    const adminProjectList =
        document.getElementById("adminProjectList");

    const cancelProjectEdit =
        document.getElementById("cancelProjectEdit");

    const saveProjectButton =
        document.getElementById("saveProjectButton");

    const projectElements = [
        projectIdInput,
        projectTitleInput,
        projectWardInput,
        projectCategoryInput,
        projectLocationInput,
        projectBudgetInput,
        projectStatusInput,
        projectProgressInput,
        projectStartDateInput,
        projectEndDateInput,
        projectImageInput,
        projectDescriptionInput,
        adminProjectList,
        saveProjectButton
    ];

    if (projectForm && projectElements.some(element => !element)) {
        console.error(
            "Some municipal project HTML elements are missing. Check their IDs."
        );
    }

    // RESET FORM

    function resetProjectForm() {
        if (!projectForm) return;

        projectForm.reset();

        if (projectIdInput) projectIdInput.value = "";

        if (saveProjectButton) {
            saveProjectButton.textContent = "Add Project";
        }

        if (cancelProjectEdit) {
            cancelProjectEdit.style.display = "none";
        }
    }

    // FORMAT BUDGET

    function formatProjectBudget(amount) {
        return new Intl.NumberFormat("en-NP", {
            style: "currency",
            currency: "NPR",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);
    }

    // LOAD PROJECTS

    async function loadMunicipalProjects() {
        if (!adminProjectList) return;

        try {
            const projects = await getAllMunicipalProjects();

            adminProjectList.innerHTML = "";

            if (!projects || projects.length === 0) {
                adminProjectList.textContent =
                    "No municipal projects have been added yet.";
                return;
            }

            projects.forEach(project => {
                const card = document.createElement("div");
                card.className = "admin-project-card";

                const title = document.createElement("h3");
                title.textContent = project.title || "Untitled Project";

                const ward = document.createElement("p");
                ward.textContent = "Ward: " + (project.ward || "N/A");

                const category = document.createElement("p");
                category.textContent =
                    "Category: " + (project.category || "N/A");

                const location = document.createElement("p");
                location.textContent =
                    "Location: " + (project.location || "N/A");

                const budget = document.createElement("p");
                budget.textContent =
                    "Estimated Budget: " +
                    formatProjectBudget(project.budget);

                const status = document.createElement("p");
                status.textContent =
                    "Status: " + (project.status || "Planned");

                const progress = document.createElement("p");
                progress.textContent =
                    "Progress: " + (project.progress ?? 0) + "%";

                const dates = document.createElement("p");
                dates.textContent =
                    "Start: " + (project.startDate || "Not specified") +
                    " | Completion: " +
                    (project.endDate || "Not specified");

                const description = document.createElement("p");
                description.textContent =
                    project.description || "No description provided.";

                card.append(
                    title,
                    ward,
                    category,
                    location,
                    budget,
                    status,
                    progress,
                    dates,
                    description
                );

                if (project.isIllustrative) {
                    const sampleLabel = document.createElement("p");

                    sampleLabel.textContent =
                        "Illustrative Sample Project - Not Official";

                    card.appendChild(sampleLabel);
                }

                const actions = document.createElement("div");
                actions.className = "project-admin-actions";

                const editButton = document.createElement("button");

                editButton.type = "button";
                editButton.textContent = "Edit Project";
                editButton.className = "edit-project-btn";

                editButton.addEventListener("click", function () {
                    editMunicipalProject(project);
                });

                const deleteButton = document.createElement("button");

                deleteButton.type = "button";
                deleteButton.textContent = "Delete Project";
                deleteButton.className = "delete-project-btn";

                deleteButton.addEventListener(
                    "click",
                    async function () {
                        if (!await confirmAction(
                            "Are you sure you want to delete this project?"
                        )) return;

                        deleteButton.disabled = true;

                        try {
                            await deleteMunicipalProject(project.id);

                            await loadMunicipalProjects();
                            await loadPriorityPollManagement();

                            alert("Project deleted successfully.");

                        } catch (error) {
                            showError("Could not delete the project:", error);
                            deleteButton.disabled = false;
                        }
                    }
                );

                actions.append(editButton, deleteButton);
                card.appendChild(actions);

                adminProjectList.appendChild(card);
            });

        } catch (error) {
            showError("Could not load municipal projects:", error);

            adminProjectList.textContent =
                "Unable to load municipal projects: " + error.message;
        }
    }

    // EDIT PROJECT

    function editMunicipalProject(project) {
        if (!projectForm) return;

        projectIdInput.value = project.id;
        projectTitleInput.value = project.title || "";
        projectWardInput.value = project.ward || "";
        projectCategoryInput.value = project.category || "";
        projectLocationInput.value = project.location || "";
        projectBudgetInput.value = project.budget ?? "";
        projectStatusInput.value = project.status || "Planned";
        projectProgressInput.value = project.progress ?? 0;
        projectStartDateInput.value = project.startDate || "";
        projectEndDateInput.value = project.endDate || "";
        projectImageInput.value =
            project.imageUrl || project.image || "";

        projectDescriptionInput.value = project.description || "";

        saveProjectButton.textContent = "Update Project";

        if (cancelProjectEdit) {
            cancelProjectEdit.style.display = "inline-block";
        }

        projectForm.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // SAVE PROJECT

    if (projectForm) {
        projectForm.addEventListener("submit", async function (event) {
            event.preventDefault();

            if (!projectElements.every(Boolean)) {
                alert("Some project form elements are missing. Check your HTML IDs.");
                return;
            }

            const title = projectTitleInput.value.trim();
            const ward = projectWardInput.value;
            const category = projectCategoryInput.value;
            const location = projectLocationInput.value.trim();
            const budget = Number(projectBudgetInput.value);
            const status = projectStatusInput.value;
            const progress = Number(projectProgressInput.value);
            const startDate = projectStartDateInput.value;
            const endDate = projectEndDateInput.value;
            const image = projectImageInput.value.trim();
            const description = projectDescriptionInput.value.trim();

            if (
                !title ||
                !ward ||
                !category ||
                !location ||
                !description ||
                !startDate ||
                !endDate
            ) {
                alert("Please fill in all required fields.");
                return;
            }

            if (!Number.isFinite(budget) || budget < 0) {
                alert("Please enter a valid project budget.");
                return;
            }

            if (
                !Number.isInteger(progress) ||
                progress < 0 ||
                progress > 100
            ) {
                alert("Progress must be a whole number between 0 and 100.");
                return;
            }

            if (endDate < startDate) {
                alert("Completion date cannot be earlier than the start date.");
                return;
            }

            if (status === "Completed" && progress !== 100) {
                alert("A completed project must have 100% progress.");
                return;
            }

            if (progress === 100 && status !== "Completed") {
                alert("A project with 100% progress must have Completed status.");
                return;
            }

            const project = {
                title,
                ward,
                category,
                location,
                budget,
                status,
                progress,
                startDate,
                endDate,
                image,
                description,
                isIllustrative: false
            };

            const existingId = projectIdInput.value;

            saveProjectButton.disabled = true;

            try {
                if (existingId) {
                    project.id = Number(existingId);

                    await updateMunicipalProject(project);

                    alert("Municipal project updated successfully.");

                } else {
                    await addMunicipalProject(project);

                    alert("Municipal project added successfully.");
                }

                resetProjectForm();

                await loadMunicipalProjects();
                await loadPriorityPollManagement();

            } catch (error) {
                showError("Could not save the project:", error);

            } finally {
                saveProjectButton.disabled = false;
            }
        });
    }

    if (cancelProjectEdit) {
        cancelProjectEdit.addEventListener("click", resetProjectForm);
    }

    // ======================================
    // ADMIN PRIORITY POLL MANAGEMENT
    // ======================================

    const adminPollStatus =
        document.getElementById("adminPollStatus");

    const openPollButton =
        document.getElementById("openPriorityPoll");

    const closePollButton =
        document.getElementById("closePriorityPoll");

    const oldToggleButton =
        document.getElementById("togglePriorityPoll");

    const refreshPriorityPoll =
        document.getElementById("refreshPriorityPoll");

    const adminTotalRatings =
        document.getElementById("adminTotalRatings");

    const adminProjectsRated =
        document.getElementById("adminProjectsRated");

    const adminHighestAverage =
        document.getElementById("adminHighestAverage");

    const adminPollResults =
        document.getElementById("adminPollResults");

    let currentPollStatus = true;

    // UPDATE POLL CONTROLS

    function updatePollControls() {
        if (adminPollStatus) {
            adminPollStatus.textContent = currentPollStatus
                ? "Poll Status: OPEN"
                : "Poll Status: CLOSED";

            adminPollStatus.className = currentPollStatus
                ? "poll-status-open"
                : "poll-status-closed";
        }

        if (openPollButton) {
            openPollButton.disabled = currentPollStatus;
        }

        if (closePollButton) {
            closePollButton.disabled = !currentPollStatus;
        }

        if (oldToggleButton) {
            oldToggleButton.textContent = currentPollStatus
                ? "Close Poll"
                : "Reopen Poll";
        }
    }

    // LOAD POLL RESULTS
    // This function only READS data. It never opens or closes the poll.

    async function loadPriorityPollManagement() {
        if (!adminPollResults) return;

        try {
            const [
                projects,
                votes,
                pollStatus
            ] = await Promise.all([
                getAllMunicipalProjects(),
                getAllPriorityPollVotes(),
                getPriorityPollStatus()
            ]);

            currentPollStatus = pollStatus?.isOpen !== false;

            updatePollControls();

            const ratingGroups = {};

            votes.forEach(vote => {
                const projectId = String(vote.projectId);

                if (!ratingGroups[projectId]) {
                    ratingGroups[projectId] = [];
                }

                const rating = Number(vote.rating);

                if (Number.isFinite(rating)) {
                    ratingGroups[projectId].push(rating);
                }
            });

            const totalRatings = votes.length;
            const ratedProjectCount = Object.keys(ratingGroups).length;

            if (adminTotalRatings) {
                adminTotalRatings.textContent = totalRatings;
            }

            if (adminProjectsRated) {
                adminProjectsRated.textContent = ratedProjectCount;
            }

            adminPollResults.innerHTML = "";

            const results = projects.map(project => {
                const ratings =
                    ratingGroups[String(project.id)] || [];

                const totalVotes = ratings.length;

                const average = totalVotes > 0
                    ? ratings.reduce((sum, rating) => sum + rating, 0) /
                      totalVotes
                    : 0;

                return {
                    project,
                    totalVotes,
                    average
                };
            });

            results.sort((a, b) => {
                if (b.average !== a.average) {
                    return b.average - a.average;
                }

                return b.totalVotes - a.totalVotes;
            });

            const ratedResults = results.filter(
                result => result.totalVotes > 0
            );

            if (adminHighestAverage) {
                adminHighestAverage.textContent =
                    ratedResults.length > 0
                        ? ratedResults[0].average.toFixed(2) + " / 5"
                        : "N/A";
            }

            if (projects.length === 0) {
                adminPollResults.textContent =
                    "No municipal projects are available.";
                return;
            }

            results.forEach((result, index) => {
                const card = document.createElement("div");

                card.className = "admin-poll-result-card";

                const title = document.createElement("h4");

                title.textContent =
                    (index + 1) + ". " +
                    (result.project.title || "Untitled Project");

                const ward = document.createElement("p");

                ward.textContent =
                    "Ward: " + (result.project.ward || "N/A");

                const average = document.createElement("p");

                average.textContent =
                    "Average Priority Rating: " +
                    (
                        result.totalVotes > 0
                            ? result.average.toFixed(2) + " / 5"
                            : "No ratings yet"
                    );

                const count = document.createElement("p");

                count.textContent =
                    "Total Ratings: " + result.totalVotes;

                const track = document.createElement("div");

                track.className = "poll-result-track";

                const fill = document.createElement("div");

                fill.className = "poll-result-fill";

                fill.style.width =
                    (result.average / 5 * 100) + "%";

                track.appendChild(fill);

                card.append(title, ward, average, count, track);

                // DELETE RATINGS ONLY - NOT THE PROJECT

                if (result.totalVotes > 0) {
                    const deleteRatingsButton =
                        document.createElement("button");

                    deleteRatingsButton.type = "button";
                    deleteRatingsButton.textContent = "Delete Ratings";
                    deleteRatingsButton.className = "delete-project-btn";

                    deleteRatingsButton.addEventListener(
                        "click",
                        async function () {
                            if (!await confirmAction(
                                "Delete all ratings for this project?"
                            )) return;

                            deleteRatingsButton.disabled = true;

                            try {
                                await deletePriorityPollVotesForProject(
                                    result.project.id
                                );

                                await loadPriorityPollManagement();

                                alert("Project ratings deleted.");

                            } catch (error) {
                                showError("Could not delete ratings:", error);
                                deleteRatingsButton.disabled = false;
                            }
                        }
                    );

                    card.appendChild(deleteRatingsButton);
                }

                adminPollResults.appendChild(card);
            });

            if (totalRatings === 0) {
                const message = document.createElement("p");

                message.className = "empty-message";
                message.textContent =
                    "No citizen ratings have been recorded yet.";

                adminPollResults.prepend(message);
            }

        } catch (error) {
            showError("Priority poll management error:", error);

            adminPollResults.textContent =
                "Unable to load poll results: " + error.message;
        }
    }

    // OPEN POLL

    async function openPoll() {
        if (currentPollStatus) return;

        if (!await confirmAction(
            "Are you sure you want to open the priority poll?"
        )) return;

        if (openPollButton) openPollButton.disabled = true;
        if (oldToggleButton) oldToggleButton.disabled = true;

        try {
            await setPriorityPollStatus(true);

            currentPollStatus = true;
            updatePollControls();

            alert("Priority poll opened successfully.");

        } catch (error) {
            showError("Could not open the poll:", error);
            await loadPriorityPollManagement();

        } finally {
            if (oldToggleButton) oldToggleButton.disabled = false;
        }
    }

    // CLOSE POLL

    async function closePoll() {
        if (!currentPollStatus) return;

        if (!await confirmAction(
            "Are you sure you want to close the priority poll?"
        )) return;

        if (closePollButton) closePollButton.disabled = true;
        if (oldToggleButton) oldToggleButton.disabled = true;

        try {
            await setPriorityPollStatus(false);

            currentPollStatus = false;
            updatePollControls();

            alert("Priority poll closed successfully.");

        } catch (error) {
            showError("Could not close the poll:", error);
            await loadPriorityPollManagement();

        } finally {
            if (oldToggleButton) oldToggleButton.disabled = false;
        }
    }

    if (openPollButton) {
        openPollButton.addEventListener("click", openPoll);
    }

    if (closePollButton) {
        closePollButton.addEventListener("click", closePoll);
    }

    // OLD TOGGLE BUTTON SUPPORT

    if (oldToggleButton) {
        oldToggleButton.addEventListener("click", function () {
            if (currentPollStatus) {
                closePoll();
            } else {
                openPoll();
            }
        });
    }

    // REFRESH RESULTS ONLY

    if (refreshPriorityPoll) {
        refreshPriorityPoll.addEventListener("click", async function () {
            refreshPriorityPoll.disabled = true;

            try {
                await loadPriorityPollManagement();
            } finally {
                refreshPriorityPoll.disabled = false;
            }
        });
    }

    // ======================================
    // SUGGESTIONS MANAGEMENT
    // ======================================

    const adminSuggestionList =
        document.getElementById("adminSuggestionList");

    const suggestionFilterButtons =
        document.querySelectorAll(".suggestion-filter-btn");

    let suggestions = [];
    let currentSuggestionStatus = "pending";

    function formatSuggestionDate(value) {
        if (!value) return "Date unavailable";

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? "Date unavailable"
            : date.toLocaleString();
    }

    // LOAD SUGGESTIONS

    async function loadSuggestions() {
        if (!adminSuggestionList) return;

        try {
            suggestions = await getAllSuggestions();

            displaySuggestions();

        } catch (error) {
            showError("Could not load suggestions:", error);

            adminSuggestionList.textContent =
                "Unable to load suggestions: " + error.message;
        }
    }

    // DISPLAY SUGGESTIONS

    function displaySuggestions() {
        if (!adminSuggestionList) return;

        adminSuggestionList.innerHTML = "";

        let filteredSuggestions = suggestions.filter(suggestion => {
            return currentSuggestionStatus === "all" ||
                suggestion.status === currentSuggestionStatus;
        });

        filteredSuggestions.sort((a, b) => {
            return new Date(b.submittedAt || 0) -
                new Date(a.submittedAt || 0);
        });

        if (filteredSuggestions.length === 0) {
            const message = document.createElement("p");

            message.className = "empty-message";
            message.textContent =
                "No " + currentSuggestionStatus +
                " suggestions available.";

            adminSuggestionList.appendChild(message);
            return;
        }

        filteredSuggestions.forEach(suggestion => {
            const card = document.createElement("div");

            card.className = "admin-suggestion-card";

            const title = document.createElement("h3");
            title.textContent =
                suggestion.title || "Untitled Suggestion";

            const ward = document.createElement("p");
            ward.textContent =
                "Ward: " + (suggestion.ward || "N/A");

            const description = document.createElement("p");
            description.textContent =
                suggestion.description || "No description provided.";

            const status = document.createElement("p");
            status.textContent =
                "Status: " + (suggestion.status || "pending");

            const date = document.createElement("small");
            date.textContent =
                "Submitted: " +
                formatSuggestionDate(suggestion.submittedAt);

            card.append(title, ward, description, status, date);

            // ADMIN REMARKS

            const remarksLabel = document.createElement("label");

            remarksLabel.textContent = "Administrative Remarks";

            const remarksInput = document.createElement("textarea");

            remarksInput.rows = 3;
            remarksInput.placeholder =
                "Write feedback or reason for your decision...";

            remarksInput.value = suggestion.adminRemarks || "";

            const saveRemarksButton =
                document.createElement("button");

            saveRemarksButton.type = "button";
            saveRemarksButton.textContent = "Save Remarks";

            saveRemarksButton.addEventListener("click", async function () {
                saveRemarksButton.disabled = true;

                try {
                    await updateSuggestion({
                        ...suggestion,
                        adminRemarks: remarksInput.value.trim()
                    });

                    await loadSuggestions();

                    alert("Administrative remarks saved.");

                } catch (error) {
                    showError("Could not save remarks:", error);
                    saveRemarksButton.disabled = false;
                }
            });

            card.append(
                remarksLabel,
                remarksInput,
                saveRemarksButton
            );

            const actions = document.createElement("div");

            actions.className = "suggestion-admin-actions";

            // APPROVE AND REJECT ONLY PENDING SUGGESTIONS

            if (suggestion.status === "pending") {
                const approveButton =
                    document.createElement("button");

                approveButton.type = "button";
                approveButton.textContent = "Approve";
                approveButton.className = "approve-btn";

                approveButton.addEventListener(
                    "click",
                    async function () {
                        if (!await confirmAction(
                            "Approve this suggestion?"
                        )) return;

                        approveButton.disabled = true;

                        try {
                            await updateSuggestion({
                                ...suggestion,
                                status: "approved",
                                adminRemarks: remarksInput.value.trim()
                            });

                            await loadSuggestions();

                            alert("Suggestion approved successfully.");

                        } catch (error) {
                            showError(
                                "Could not approve suggestion:",
                                error
                            );

                            approveButton.disabled = false;
                        }
                    }
                );

                const rejectButton =
                    document.createElement("button");

                rejectButton.type = "button";
                rejectButton.textContent = "Reject";
                rejectButton.className = "reject-btn";

                rejectButton.addEventListener(
                    "click",
                    async function () {
                        if (!await confirmAction(
                            "Reject this suggestion?"
                        )) return;

                        rejectButton.disabled = true;

                        try {
                            await updateSuggestion({
                                ...suggestion,
                                status: "rejected",
                                adminRemarks: remarksInput.value.trim()
                            });

                            await loadSuggestions();

                            alert("Suggestion rejected.");

                        } catch (error) {
                            showError(
                                "Could not reject suggestion:",
                                error
                            );

                            rejectButton.disabled = false;
                        }
                    }
                );

                actions.append(approveButton, rejectButton);
            }

            // DELETE SUGGESTION

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-project-btn";

            deleteButton.addEventListener(
                "click",
                async function () {
                    if (!await confirmAction(
                        "Are you sure you want to permanently delete this suggestion?"
                    )) return;

                    deleteButton.disabled = true;

                    try {
                        await deleteSuggestion(suggestion.id);

                        await loadSuggestions();

                        alert("Suggestion deleted successfully.");

                    } catch (error) {
                        showError("Could not delete suggestion:", error);
                        deleteButton.disabled = false;
                    }
                }
            );

            actions.appendChild(deleteButton);
            card.appendChild(actions);

            adminSuggestionList.appendChild(card);
        });
    }

    // SUGGESTION FILTERS

    suggestionFilterButtons.forEach(button => {
        button.addEventListener("click", function () {
            suggestionFilterButtons.forEach(btn => {
                btn.classList.remove("active");
            });

            this.classList.add("active");
            currentSuggestionStatus = this.dataset.status;

            displaySuggestions();
        });
    });

    // ======================================
    // INITIALIZE DASHBOARD
    // ======================================

    await loadComplaints();
    await displayContentReports();
    await loadMunicipalProjects();
    await loadPriorityPollManagement();
    await loadSuggestions();

});
