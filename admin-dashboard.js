
// ======================================
// NAGARIK ONE - ADMIN DASHBOARD
// ======================================

document.addEventListener("DOMContentLoaded", async function () {

    // ======================================
    // GET HTML ELEMENTS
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
        mediaURLs.forEach(function (url) {
            URL.revokeObjectURL(url);
        });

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
            console.error("Could not load complaints:", error);

            if (complaintList) {
                complaintList.textContent =
                    "Unable to load complaints: " + error.message;
            }
        }
    }

    // ======================================
    // DISPLAY CONTENT REPORTS
    // ======================================

    async function displayContentReports() {

        const reportList =
            document.getElementById("contentReportList");

        if (!reportList) return;

        try {
            const allComplaints = await getAllComplaints();

            reportList.innerHTML = "";

            let totalReports = 0;

            allComplaints.forEach(function (complaint) {

                const reports = complaint.contentReports || [];

                reports.forEach(function (report, index) {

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
                        (Number.isNaN(submittedDate.getTime())
                            ? "Date unavailable"
                            : submittedDate.toLocaleString());

                    card.append(title, reason, details, status, date);

                    if (report.status === "pending") {

                        const actions = document.createElement("div");
                        actions.className = "content-report-actions";

                        const reviewedButton =
                            document.createElement("button");

                        reviewedButton.type = "button";
                        reviewedButton.textContent = "Mark as Reviewed";

                        reviewedButton.addEventListener(
                            "click",
                            async function () {

                                if (!await window.siteConfirm(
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
                                    console.error(error);

                                    alert(
                                        "Could not update the report: " +
                                        error.message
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

                                if (!await window.siteConfirm(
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
                                    console.error(error);

                                    alert(
                                        "Could not dismiss the report: " +
                                        error.message
                                    );

                                    dismissButton.disabled = false;
                                }
                            }
                        );

                        actions.append(reviewedButton, dismissButton);
                        card.appendChild(actions);
                    }

                    addDelete(card,'report',complaint,index);
            reportList.appendChild(card);
                });
            });

            if (totalReports === 0) {
                reportList.textContent =
                    "No content reports have been submitted.";
            }

        } catch (error) {
            console.error("Could not load content reports:", error);

            reportList.textContent =
                "Unable to load content reports.";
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
    // FORMAT SUBMISSION DATE
    // ======================================

    function formatSubmissionDate(dateValue) {

        if (!dateValue) return "Date and time unavailable";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Date and time unavailable";
        }

        return date.toLocaleString();
    }

    // ======================================
    // UPDATE COMPLAINT FIELD
    // ======================================

    async function updateComplaintField(complaintId, field, newValue) {

        const allComplaints = await getAllComplaints();

        const latestComplaint = allComplaints.find(function (item) {
            return item.id === complaintId;
        });

        if (!latestComplaint) {
            throw new Error("Complaint not found.");
        }

        const updatedComplaint = {
            ...latestComplaint,
            [field]: newValue
        };

        await updateComplaint(updatedComplaint);

        const refreshedComplaints = await getAllComplaints();

        const savedComplaint = refreshedComplaints.find(function (item) {
            return item.id === complaintId;
        });

        if (!savedComplaint) {
            throw new Error("Updated complaint could not be found.");
        }

        if (
            latestComplaint.mediaBlob &&
            latestComplaint.mediaBlob.size > 0 &&
            (
                !savedComplaint.mediaBlob ||
                savedComplaint.mediaBlob.size !== latestComplaint.mediaBlob.size
            )
        ) {
            throw new Error(
                "The uploaded media was not preserved during the update."
            );
        }

        return savedComplaint;
    }

    // ======================================
    // DISPLAY COMPLAINT MEDIA
    // ======================================

    function displayComplaintMedia(complaint, complaintCard) {

        const mediaBlob = complaint.mediaBlob;

        if (
            !mediaBlob ||
            typeof mediaBlob.size !== "number" ||
            mediaBlob.size <= 0
        ) {
            const message = document.createElement("p");

            message.textContent =
                "No valid uploaded media is available.";

            complaintCard.appendChild(message);
            return;
        }

        const mediaType =
            complaint.mediaType || mediaBlob.type || "";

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

            complaintCard.appendChild(image);

        } else if (mediaType.startsWith("video/")) {

            const video = document.createElement("video");

            video.src = mediaURL;
            video.controls = true;
            video.className = "complaint-media";

            complaintCard.appendChild(video);

        } else {

            URL.revokeObjectURL(mediaURL);

            mediaURLs = mediaURLs.filter(url => url !== mediaURL);

            const message = document.createElement("p");

            message.textContent =
                "Uploaded media format could not be identified.";

            complaintCard.appendChild(message);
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

            selectedComplaints = selectedComplaints.filter(
                function (complaint) {

                    const title =
                        (complaint.title || "").toLowerCase();

                    const description =
                        (complaint.description || "").toLowerCase();

                    const ward =
                        String(complaint.ward || "").toLowerCase();

                    return (
                        title.includes(searchText) ||
                        description.includes(searchText) ||
                        ward.includes(searchText) ||
                        ("ward " + ward).includes(searchText)
                    );
                }
            );
        }

        if (selectedComplaints.length === 0) {

            const emptyMessage = document.createElement("p");

            emptyMessage.className = "empty-message";

            emptyMessage.textContent =
                "No matching " + status + " complaints found.";

            complaintList.appendChild(emptyMessage);

            return;
        }

        selectedComplaints.forEach(function (complaint) {

            const complaintCard = document.createElement("div");
            complaintCard.className = "complaint-card";

            const title = document.createElement("h3");
            title.textContent =
                complaint.title || "Untitled Report";

            const ward = document.createElement("p");
            ward.textContent = "Ward: " + (complaint.ward || "N/A");

            const description = document.createElement("p");
            description.textContent =
                complaint.description || "";

            const submittedDate = document.createElement("p");
            submittedDate.textContent =
                "Submitted: " +
                formatSubmissionDate(complaint.submittedAt);

            const statusText = document.createElement("p");
            statusText.textContent =
                "Status: " + complaint.status;

            complaintCard.append(
                title,
                ward,
                description,
                submittedDate,
                statusText
            );

            displayComplaintMedia(complaint, complaintCard);

            // WORK PROGRESS CONTROLS

            if (complaint.status === "approved") {

                const workStatusLabel =
                    document.createElement("label");

                workStatusLabel.textContent =
                    "Update Work Progress:";

                workStatusLabel.htmlFor =
                    "work-status-" + complaint.id;

                const workStatusSelect =
                    document.createElement("select");

                workStatusSelect.className =
                    "work-status-select";

                workStatusSelect.id =
                    "work-status-" + complaint.id;

                const workStatuses = [
                    "Submitted",
                    "Under Review",
                    "In Progress",
                    "Completed",
                    "Citizen Review"
                ];

                workStatuses.forEach(function (workStatus) {

                    const option =
                        document.createElement("option");

                    option.value = workStatus;
                    option.textContent = workStatus;

                    option.selected =
                        (complaint.workStatus || "Submitted") === workStatus;

                    workStatusSelect.appendChild(option);
                });

                const saveWorkStatusButton =
                    document.createElement("button");

                saveWorkStatusButton.type = "button";
                saveWorkStatusButton.textContent =
                    "Save Work Status";

                saveWorkStatusButton.className = "approve-btn";

                saveWorkStatusButton.addEventListener(
                    "click",
                    async function () {

                        const newWorkStatus = workStatusSelect.value;

                        saveWorkStatusButton.disabled = true;

                        try {

                            await updateComplaintField(
                                complaint.id,
                                "workStatus",
                                newWorkStatus
                            );

                            await loadComplaints();

                            alert("Work progress updated successfully.");

                        } catch (error) {

                            console.error("Work status update error:", error);

                            alert(
                                "Could not update work progress: " +
                                error.message
                            );

                            saveWorkStatusButton.disabled = false;
                        }
                    }
                );

                complaintCard.append(
                    workStatusLabel,
                    workStatusSelect,
                    saveWorkStatusButton
                );
            }

            // PENDING COMPLAINT ACTIONS

            if (status === "pending") {

                const actions = document.createElement("div");
                actions.className = "complaint-actions";

                const approveButton =
                    document.createElement("button");

                approveButton.type = "button";
                approveButton.className = "approve-btn";
                approveButton.textContent = "Approve";

                approveButton.addEventListener("click", function () {
                    changeStatus(complaint, "approved");
                });

                const rejectButton =
                    document.createElement("button");

                rejectButton.type = "button";
                rejectButton.className = "reject-btn";
                rejectButton.textContent = "Reject";

                rejectButton.addEventListener("click", function () {
                    changeStatus(complaint, "rejected");
                });

                const changesButton =
                    document.createElement("button");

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

                complaintCard.appendChild(actions);
            }

            addDelete(complaintCard,'complaint',complaint);
            complaintList.appendChild(complaintCard);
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

            console.error("Status update error:", error);

            alert(
                "Could not update the complaint: " + error.message
            );
        }
    }

    // ======================================
    // SEARCH INPUT
    // ======================================

    if (complaintSearch) {

        complaintSearch.addEventListener("input", function () {

            searchText =
                this.value.trim().toLowerCase();

            displayComplaints(currentStatus);
        });
    }

    // ======================================
    // FILTER BUTTONS
    // ======================================

    filterButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            filterButtons.forEach(function (btn) {
                btn.classList.remove("active");
            });

            this.classList.add("active");

            currentStatus = this.dataset.status;

            displayComplaints(currentStatus);
        });
    });

    // ======================================
    // MUNICIPAL PROJECT MANAGEMENT
    // ======================================

    const projectForm = document.getElementById("projectForm");
    const projectIdInput = document.getElementById("projectId");
    const projectTitleInput = document.getElementById("projectTitle");
    const projectWardInput = document.getElementById("projectWard");
    const projectCategoryInput = document.getElementById("projectCategory");
    const projectLocationInput = document.getElementById("projectLocation");
    const projectBudgetInput = document.getElementById("projectBudget");
    const projectStatusInput = document.getElementById("projectStatus");
    const projectProgressInput = document.getElementById("projectProgress");
    const projectStartDateInput = document.getElementById("projectStartDate");
    const projectEndDateInput = document.getElementById("projectEndDate");
    const projectImageInput = document.getElementById("projectImage");
    const projectDescriptionInput = document.getElementById("projectDescription");

    const adminProjectList = document.getElementById("adminProjectList");
    const cancelProjectEdit = document.getElementById("cancelProjectEdit");
    const saveProjectButton = document.getElementById("saveProjectButton");

    // CHECK PROJECT FORM ELEMENTS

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

    // RESET PROJECT FORM

    function resetProjectForm() {

        if (!projectForm) return;

        projectForm.reset();

        if (projectIdInput) {
            projectIdInput.value = "";
        }

        if (saveProjectButton) {
            saveProjectButton.textContent = "Add Project";
        }

        if (cancelProjectEdit) {
            cancelProjectEdit.style.display = "none";
        }
    }

    // FORMAT PROJECT BUDGET

    function formatProjectBudget(amount) {

        return new Intl.NumberFormat("en-NP", {
            style: "currency",
            currency: "NPR",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);
    }

    // LOAD MUNICIPAL PROJECTS

    async function loadMunicipalProjects() {

        if (!adminProjectList) return;

        try {

            if (typeof getAllMunicipalProjects !== "function") {
                throw new Error(
                    "getAllMunicipalProjects() is missing from complaint-storage.js."
                );
            }

            const projects = await getAllMunicipalProjects();

            adminProjectList.innerHTML = "";

            if (!projects || projects.length === 0) {

                adminProjectList.textContent =
                    "No municipal projects have been added yet.";

                return;
            }

            projects.forEach(function (project) {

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

                // EDIT AND DELETE BUTTONS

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

                        if (!await window.siteConfirm(
                            "Are you sure you want to delete this project?"
                        )) return;

                        deleteButton.disabled = true;

                        try {

                            if (typeof deleteMunicipalProject !== "function") {
                                throw new Error(
                                    "deleteMunicipalProject() is missing from complaint-storage.js."
                                );
                            }

                            await deleteMunicipalProject(project.id);

                            await loadMunicipalProjects();

                            alert("Project deleted successfully.");

                        } catch (error) {

                            console.error("Project deletion error:", error);

                            alert(
                                "Could not delete the project: " +
                                error.message
                            );

                            deleteButton.disabled = false;
                        }
                    }
                );

                actions.append(editButton, deleteButton);
                card.appendChild(actions);

                addDelete(card,'project',project);
            adminProjectList.appendChild(card);
            });

        } catch (error) {

            console.error("Could not load municipal projects:", error);

            adminProjectList.textContent =
                "Unable to load municipal projects: " + error.message;
        }
    }

    // EDIT MUNICIPAL PROJECT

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
        projectImageInput.value = project.imageUrl || project.image || "";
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

    // SAVE OR UPDATE PROJECT

    if (projectForm) {

        projectForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            if (!projectElements.every(element => element)) {
                alert(
                    "Some project form elements are missing. Check your HTML IDs."
                );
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

            // VALIDATION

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

                alert(
                    "Completion date cannot be earlier than the start date."
                );

                return;
            }

            if (status === "Completed" && progress !== 100) {

                alert("A completed project must have 100% progress.");
                return;
            }

            if (progress === 100 && status !== "Completed") {

                alert(
                    "A project with 100% progress must have Completed status."
                );

                return;
            }

            const project = {
                title: title,
                ward: ward,
                category: category,
                location: location,
                budget: budget,
                status: status,
                progress: progress,
                startDate: startDate,
                endDate: endDate,
                image: image,
                description: description,
                isIllustrative: false
            };

            const existingId = projectIdInput.value;

            saveProjectButton.disabled = true;

            try {

                if (existingId) {

                    if (typeof updateMunicipalProject !== "function") {
                        throw new Error(
                            "updateMunicipalProject() is missing from complaint-storage.js."
                        );
                    }

                    project.id = Number(existingId);

                    await updateMunicipalProject(project);

                    alert("Municipal project updated successfully.");

                } else {

                    if (typeof addMunicipalProject !== "function") {
                        throw new Error(
                            "addMunicipalProject() is missing from complaint-storage.js."
                        );
                    }

                    await addMunicipalProject(project);

                    alert("Municipal project added successfully.");
                }

                resetProjectForm();

                await loadMunicipalProjects();

            } catch (error) {

                console.error("Project saving error:", error);

                alert(
                    "Could not save the project: " + error.message
                );

            } finally {

                saveProjectButton.disabled = false;
            }
        });
    }

    // CANCEL PROJECT EDITING

    if (cancelProjectEdit) {

        cancelProjectEdit.addEventListener("click", function () {
            resetProjectForm();
        });
    }
// ======================================
// ADMIN PRIORITY POLL MANAGEMENT
// ======================================

const adminPollStatus =
    document.getElementById("adminPollStatus");

const togglePriorityPoll =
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


// LOAD AND DISPLAY POLL RESULTS

async function loadPriorityPollManagement() {

    if (!adminPollResults) return;

    try {

        const projects = await getAllMunicipalProjects();

        const votes = await getAllPriorityPollVotes();

        const pollStatus = await getPriorityPollStatus();

       currentPollStatus = pollStatus !== false;

        // UPDATE POLL STATUS

        if (adminPollStatus) {

            adminPollStatus.textContent = currentPollStatus
                ? "Poll Status: OPEN"
                : "Poll Status: CLOSED";

            adminPollStatus.className = currentPollStatus
                ? "poll-status-open"
                : "poll-status-closed";
        }

        if (togglePriorityPoll) {

            togglePriorityPoll.textContent = currentPollStatus
                ? "Close Poll"
                : "Reopen Poll";
        }

        // GROUP RATINGS BY PROJECT

        const ratingGroups = {};

        votes.forEach(function (vote) {

            const projectId = String(vote.projectId);

            if (!ratingGroups[projectId]) {
                ratingGroups[projectId] = [];
            }

            ratingGroups[projectId].push(
                Number(vote.rating)
            );
        });

        const totalRatings = votes.length;

        const ratedProjectCount =
            Object.keys(ratingGroups).length;

        if (adminTotalRatings) {
            adminTotalRatings.textContent = totalRatings;
        }

        if (adminProjectsRated) {
            adminProjectsRated.textContent = ratedProjectCount;
        }

        adminPollResults.innerHTML = "";

        // PREPARE PROJECT RESULTS

        const results = projects.map(function (project) {

            const ratings =
                ratingGroups[String(project.id)] || [];

            const totalVotes = ratings.length;

            const average = totalVotes > 0
                ? ratings.reduce(
                    (sum, rating) => sum + rating, 0
                ) / totalVotes
                : 0;

            return {
                project: project,
                totalVotes: totalVotes,
                average: average
            };

        });

        results.sort(function (a, b) {

            if (b.average !== a.average) {
                return b.average - a.average;
            }

            return b.totalVotes - a.totalVotes;
        });

        // HIGHEST AVERAGE

        const ratedResults = results.filter(
            result => result.totalVotes > 0
        );

        if (adminHighestAverage) {

            adminHighestAverage.textContent =
                ratedResults.length > 0
                    ? ratedResults[0].average.toFixed(2) + " / 5"
                    : "N/A";
        }

        // NO PROJECTS

        if (projects.length === 0) {

            adminPollResults.textContent =
                "No municipal projects are available.";

            return;
        }

        // DISPLAY EACH PROJECT

        results.forEach(function (result, index) {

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

            const progressTrack =
                document.createElement("div");

            progressTrack.className = "poll-result-track";

            const progressFill =
                document.createElement("div");

            progressFill.className = "poll-result-fill";

            progressFill.style.width =
                (result.average / 5 * 100) + "%";

            progressTrack.appendChild(progressFill);

            card.append(
                title,
                ward,
                average,
                count,
                progressTrack
            );

            addDelete(card,'poll',result.project);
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

        console.error(
            "Priority poll management error:",
            error
        );

        adminPollResults.textContent =
            "Unable to load poll results: " + error.message;
    }
}


// OPEN OR CLOSE THE POLL

if (togglePriorityPoll) {

    togglePriorityPoll.addEventListener(
        "click",
        async function () {

            const newStatus = !currentPollStatus;

            const confirmation = await window.siteConfirm(
                newStatus
                    ? "Are you sure you want to reopen the poll?"
                    : "Are you sure you want to close the poll?"
            );

            if (!confirmation) return;

            togglePriorityPoll.disabled = true;

            try {

                await setPriorityPollStatus(newStatus);

                await loadPriorityPollManagement();

                alert(
                    newStatus
                        ? "Priority poll reopened."
                        : "Priority poll closed."
                );

            } catch (error) {

                console.error(error);

                alert(
                    "Could not update poll status: " +
                    error.message
                );

            } finally {

                togglePriorityPoll.disabled = false;
            }
        }
    );
}


// REFRESH RESULTS

if (refreshPriorityPoll) {

    refreshPriorityPoll.addEventListener(
        "click",
        loadPriorityPollManagement
    );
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

    // FORMAT SUGGESTION DATE

    function formatSuggestionDate(dateValue) {

        if (!dateValue) return "Date unavailable";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Date unavailable";
        }

        return date.toLocaleString();
    }

    // LOAD SUGGESTIONS

    async function loadSuggestions() {

        if (!adminSuggestionList) return;

        try {

            if (typeof getAllSuggestions !== "function") {
                throw new Error(
                    "getAllSuggestions() is missing from complaint-storage.js."
                );
            }

            suggestions = await getAllSuggestions();

            displaySuggestions();

        } catch (error) {

            console.error("Could not load suggestions:", error);

            adminSuggestionList.textContent =
                "Unable to load suggestions: " + error.message;
        }
    }

    // DISPLAY SUGGESTIONS

    function displaySuggestions() {

        if (!adminSuggestionList) return;

        adminSuggestionList.innerHTML = "";

        let filteredSuggestions = suggestions.filter(
            function (suggestion) {

                return currentSuggestionStatus === "all" ||
                    suggestion.status === currentSuggestionStatus;
            }
        );

        // SHOW NEWEST SUGGESTIONS FIRST

        filteredSuggestions.sort(function (a, b) {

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

        filteredSuggestions.forEach(function (suggestion) {

            const card = document.createElement("div");

            card.className = "admin-suggestion-card";

            // TITLE

            const title = document.createElement("h3");

            title.textContent =
                suggestion.title || "Untitled Suggestion";

            // WARD

            const ward = document.createElement("p");

            ward.textContent =
                "Ward: " + (suggestion.ward || "N/A");

            // DESCRIPTION

            const description = document.createElement("p");

            description.textContent =
                suggestion.description || "No description provided.";

            // STATUS

            const status = document.createElement("p");

            status.textContent =
                "Status: " + (suggestion.status || "pending");

            // SUBMISSION DATE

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

            // SAVE REMARKS BUTTON

            const saveRemarksButton =
                document.createElement("button");

            saveRemarksButton.type = "button";

            saveRemarksButton.textContent = "Save Remarks";

            saveRemarksButton.addEventListener(
                "click",
                async function () {

                    saveRemarksButton.disabled = true;

                    try {

                        await updateSuggestion({
                            ...suggestion,
                            adminRemarks: remarksInput.value.trim()
                        });

                        await loadSuggestions();

                        alert("Administrative remarks saved.");

                    } catch (error) {

                        console.error(error);

                        alert(
                            "Could not save remarks: " + error.message
                        );

                        saveRemarksButton.disabled = false;
                    }
                }
            );

            card.append(
                remarksLabel,
                remarksInput,
                saveRemarksButton
            );

            // APPROVE BUTTON

            const approveButton =
                document.createElement("button");

            approveButton.type = "button";

            approveButton.textContent = "Approve";

            approveButton.className = "approve-btn";

            approveButton.addEventListener(
                "click",
                async function () {

                    if (!await window.siteConfirm("Approve this suggestion?")) return;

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

                        console.error(error);

                        alert(
                            "Could not approve suggestion: " +
                            error.message
                        );

                        approveButton.disabled = false;
                    }
                }
            );

            // REJECT BUTTON

            const rejectButton =
                document.createElement("button");

            rejectButton.type = "button";

            rejectButton.textContent = "Reject";

            rejectButton.className = "reject-btn";

            rejectButton.addEventListener(
                "click",
                async function () {

                    if (!await window.siteConfirm("Reject this suggestion?")) return;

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

                        console.error(error);

                        alert(
                            "Could not reject suggestion: " +
                            error.message
                        );

                        rejectButton.disabled = false;
                    }
                }
            );

            // DELETE BUTTON

            const deleteButton =
                document.createElement("button");

            deleteButton.type = "button";

            deleteButton.textContent = "Delete";

            deleteButton.className = "delete-project-btn";

            deleteButton.addEventListener(
                "click",
                async function () {

                    if (!await window.siteConfirm(
                        "Are you sure you want to permanently delete this suggestion?"
                    )) return;

                    deleteButton.disabled = true;

                    try {

                        await deleteSuggestion(suggestion.id);

                        await loadSuggestions();

                        alert("Suggestion deleted successfully.");

                    } catch (error) {

                        console.error(error);

                        alert(
                            "Could not delete suggestion: " +
                            error.message
                        );

                        deleteButton.disabled = false;
                    }
                }
            );

            const actions = document.createElement("div");

            actions.className = "suggestion-admin-actions";

            actions.append(
                approveButton,
                rejectButton,
                deleteButton
            );

            card.appendChild(actions);

            addDelete(card,'suggestion',suggestion);
            adminSuggestionList.appendChild(card);
        });
    }

    // SUGGESTION FILTER BUTTONS

    suggestionFilterButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            suggestionFilterButtons.forEach(function (btn) {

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
