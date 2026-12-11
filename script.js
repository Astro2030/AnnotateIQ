
let annotationRecords = [];
let csvErrors = [];
let latestErrorDetails = [];


// STEP 2: Create validation function

const allowedSpeakers = ["S1", "S2", "S3"];

const allowedLanguages = [
    "English",
    "Swahili",
    "French"
];

function validateData(records) {

    let totalRecords = records.length;
    let errorsDetected = 0;
    let affectedRecords = 0;

    const errorDetails = [];
    const seenIds = new Set();

    records.forEach((record, index) => {

        const rowNumber = index + 2; // +2 to account for header row and 0-based index

        let recordHasError = false;

        // Rule 1 and 2: Recording ID
        if (!record.recordingId || record.recordingId.trim() === "") {

            errorsDetected++;
            recordHasError = true;

            errorDetails.push({
                recordingId: record.recordingId || "Missing ID",
                rowNumber: rowNumber,
                issue: "Recording ID is empty"
            });

        } else if (seenIds.has(record.recordingId)) {

            errorsDetected++;
            recordHasError = true;

            errorDetails.push({
                recordingId: record.recordingId,
                rowNumber: rowNumber,
                issue: "Duplicate Recording ID"
             });

        } else {

            seenIds.add(record.recordingId);

        }

        // Rule 3: Transcript
        if (!record.transcript || record.transcript.trim() === "") {

            errorsDetected++;
            recordHasError = true;

            errorDetails.push({
                recordingId: record.recordingId,
                rowNumber: rowNumber,
                issue: "Transcript is empty"
            });

        }

        // Rule 4: Speaker
        if (!allowedSpeakers.includes(record.speaker)) {

            errorsDetected++;
            recordHasError = true;

            errorDetails.push({
                recordingId: record.recordingId,
                rowNumber: rowNumber,
                issue: "Invalid Speaker" + record.speaker
            });
        }

        // Rule 5: Language
        if (!allowedLanguages.includes(record.language)) {

            errorsDetected++;
            recordHasError = true;

            errorDetails.push({
                recordingId: record.recordingId,
                rowNumber: rowNumber,
                issue: "Invalid Language" + record.language
            });
        }

        // Rule 6: Annotator ID
        if (!record.annotatorId || record.annotatorId.trim() === "") {

            errorsDetected++;
            recordHasError = true;

            errorDetails.push({
                recordingId: record.recordingId,
                rowNumber: rowNumber,
                issue: "Annotator ID is empty"
            });

        }

        if (recordHasError) {

            affectedRecords++;

        }

    });

    let qualityScore = totalRecords === 0
        ? 0
        : ((totalRecords - affectedRecords) / totalRecords) * 100;

    return {
        totalRecords,
        errorsDetected,
        affectedRecords,
        qualityScore,
        errorDetails
    };

}


// STEP 3: Connect JavaScript to the dashboard

function updateDashboard(results) {

    if( results.totalRecords === 0 && results.errorsDetected === 0) {
        document.getElementById("validRecords").textContent = 0;
        document.getElementById("invalidRecords").textContent = 0;
        document.getElementById("errorRate").textContent = "0%";
        document.getElementById("activityMessage").textContent = "No records to validate.";
        return;
    }
    document.getElementById("totalRecords").textContent =
        results.totalRecords;

    document.getElementById("errorsDetected").textContent =
        results.errorsDetected;

    document.getElementById("qualityScore").textContent =
        results.qualityScore.toFixed(1) + "%";

    document.getElementById("activityMessage").textContent =
        results.affectedRecords +
        " records require attention. Validation completed.";

    document.getElementById("validRecords").textContent =
        results.totalRecords - results.affectedRecords;

    document.getElementById("invalidRecords").textContent =
        results.affectedRecords;

    document.getElementById("errorRate").textContent =
        results.totalRecords === 0
            ? "0%"
            : ((results.affectedRecords / results.totalRecords) * 100).toFixed(1) + "%";

}

function displayErrors(errorDetails) {

    const tableBody = document.getElementById("errorTableBody");

    tableBody.innerHTML = "";

    errorDetails.forEach(error => {

        const row = document.createElement("tr");

        const rowNumberCell = document.createElement("td");
        rowNumberCell.textContent = error.rowNumber ?? "N/A";

        const recordingCell = document.createElement("td");
        recordingCell.textContent = error.recordingId;

        const issueCell = document.createElement("td");
        issueCell.textContent = error.issue;

        row.appendChild(rowNumberCell);
        row.appendChild(recordingCell);
        row.appendChild(issueCell);

        tableBody.appendChild(row);

    });

}

function escapeCSV(value) {

    const text = String(value ?? "");

    return '"' + text.replace(/"/g, '""') + '"';

}

function convertErrorsToCSV(errorDetails) {

    const headers = ["CSV Row", "Recording ID", "Issue"];

    const rows = errorDetails.map(error => [
        error.rowNumber ?? "N/A",
        error.recordingId ?? "Unknown",
        error.issue ?? "Unknown issue"
    ]);

    const csvRows = [
        
        headers.map(escapeCSV).join(","),
        ...rows.map(row => row.map(escapeCSV).join(","))
    ];

    return csvRows.join("\n");
}

function downloadErrorReport() {

    const csvContent = convertErrorsToCSV(latestErrorDetails);

    const blob = new Blob([csvContent], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "AnnotateIQ_Error_Report.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// STEP 6: Convert CSV text into JavaScript objects


function parseCSV(csvText) {

    const result = Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        transformHeader: header => header.trim().toLowerCase()
    });

    const requiredHeaders = [
        "recording_id",
        "transcript",
        "speaker",
        "language",
        "annotator_id"
    ];

    const headers = result.meta.fields || [];

    const missingHeaders = requiredHeaders.filter(header => {
        return !headers.includes(header);
    });

    const errors = [];

    // Check required columns
    missingHeaders.forEach(header => {
        errors.push({
            recordingId: "CSV File",
            issue: "Missing required column: " + header
        });
    });

    // Collect Papa Parse errors
    result.errors.forEach(error => {
        errors.push({
            recordingId: "CSV File",
            issue: error.message
        });
    });

    // Convert valid rows into our application format
    const records = result.data
        .filter(row => {
            return requiredHeaders.every(header =>
                Object.prototype.hasOwnProperty.call(row, header)
            );
        })
        .map(row => ({
            recordingId: String(row.recording_id ?? "").trim(),
            transcript: String(row.transcript ?? "").trim(),
            speaker: String(row.speaker ?? "").trim(),
            language: String(row.language ?? "").trim(),
            annotatorId: String(row.annotator_id ?? "").trim()
        }));

    return {
        records: missingHeaders.length > 0 ? [] : records,
        errors: errors
    };
}


// STEP 4: Activate the validation button

document.getElementById("validateButton")
    .addEventListener("click", function() {

        if (annotationRecords.length === 0) {

            if (csvErrors.length > 0) {

                displayErrors(csvErrors);

            } else {

                alert("Please upload a CSV file first.");

            }

            return;

        }

        const results = validateData(annotationRecords);

        updateDashboard(results);

        const allErrors = [
            ...csvErrors,
            ...results.errorDetails
        ];

        latestErrorDetails = allErrors;

        displayErrors(allErrors);

});


// STEP 5: Read the uploaded CSV file

const fileInput = document.getElementById("annotationFile");
    fileInput.addEventListener("change", function(event) {

        const file = event.target.files[0];

        if (!file) {
            return;
        }

        const reader = new FileReader();

            reader.onload = function(loadEvent) {

            const csvText = loadEvent.target.result;

            try {

                const parsedData = parseCSV(csvText);

                annotationRecords = parsedData.records;

                csvErrors = parsedData.errors;

                displayErrors(csvErrors);

            } catch (error) {

                annotationRecords = [];

                csvErrors = [{
                    recordingId: "CSV File",
                    issue: error.message
                }];

                displayErrors(csvErrors);

        }

};

    reader.onerror = function() {
        console.log("Error reading the CSV file.");
    };

    reader.readAsText(file);

});

document.getElementById("downloadReportButton")
    .addEventListener("click", function() {

        downloadErrorReport();

    });
