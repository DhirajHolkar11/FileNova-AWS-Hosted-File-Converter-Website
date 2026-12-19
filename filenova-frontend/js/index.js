
/* =========================
   1. Get HTML elements
========================= */

const uploadArea = document.getElementById("uploadArea");
const fileInput = document.getElementById("fileInput");
const browseButton = document.getElementById("browseButton");

const selectedFileContainer = document.getElementById("selectedFile");
const fileNameElement = document.getElementById("fileName");
const fileSizeElement = document.getElementById("fileSize");

const removeButton = document.getElementById("removeButton");
const convertButton = document.getElementById("convertButton");
const statusMessage = document.getElementById("statusMessage");
const currentYearElement = document.getElementById("currentYear");

/* =========================
   2. Configuration
========================= */

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
const ALLOWED_EXTENSION = ".docx";

// AWS deployment: API requests go through CloudFront.
const API_BASE_URL = "";

let selectedFile = null;
let isConverting = false;

/* =========================
   3. Display current year
========================= */

currentYearElement.textContent = new Date().getFullYear();

/* =========================
   4. Open file selector
========================= */

browseButton.addEventListener("click", () => {
    fileInput.click();
});

uploadArea.addEventListener("click", (event) => {
    if (event.target.closest("button")) {
        return;
    }

    fileInput.click();
});

uploadArea.addEventListener("keydown", (event) => {
    if (event.target !== uploadArea) {
        return;
    }

    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        fileInput.click();
    }
});

/* =========================
   5. Handle file selection
========================= */

fileInput.addEventListener("change", (event) => {
    const file = event.target.files[0];

    if (file) {
        validateAndSelectFile(file);
    }
});

/* =========================
   6. Validate the file
========================= */

function validateAndSelectFile(file) {
    clearStatus();

    const fileName = file.name.toLowerCase();

    if (!fileName.endsWith(ALLOWED_EXTENSION)) {
        resetFileSelection();
        showStatus(
            "Please select a Word document (.docx).",
            "error"
        );
        return;
    }

    if (file.size === 0) {
        resetFileSelection();
        showStatus(
            "This file is empty. Please choose another document.",
            "error"
        );
        return;
    }

    if (file.size > MAX_FILE_SIZE) {
        resetFileSelection();
        showStatus(
            "Your file exceeds the 20 MB limit. Please choose a smaller file.",
            "error"
        );
        return;
    }

    selectedFile = file;
    displaySelectedFile(file);
}

/* =========================
   7. Display file details
========================= */

function displaySelectedFile(file) {
    fileNameElement.textContent = file.name;
    fileSizeElement.textContent = formatFileSize(file.size);

    selectedFileContainer.hidden = false;
    uploadArea.hidden = true;

    convertButton.disabled = false;

    clearStatus();
}

function formatFileSize(bytes) {
    if (bytes < 1024) {
        return `${bytes} bytes`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* =========================
   8. Remove selected file
========================= */

removeButton.addEventListener("click", () => {
    if (isConverting) {
        return;
    }

    resetFileSelection();
    clearStatus();
});

function resetFileSelection() {
    selectedFile = null;
    fileInput.value = "";

    selectedFileContainer.hidden = true;
    uploadArea.hidden = false;

    convertButton.disabled = true;
}

/* =========================
   9. Drag and drop
========================= */

["dragenter", "dragover"].forEach((eventName) => {
    uploadArea.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();

        uploadArea.classList.add("drag-over");
    });
});

["dragleave", "drop"].forEach((eventName) => {
    uploadArea.addEventListener(eventName, (event) => {
        event.preventDefault();
        event.stopPropagation();

        uploadArea.classList.remove("drag-over");
    });
});

uploadArea.addEventListener("drop", (event) => {
    const file = event.dataTransfer.files[0];

    if (file) {
        validateAndSelectFile(file);
    }
});

/* =========================
   10. Convert Word to PDF
========================= */

convertButton.addEventListener("click", async () => {
    if (!selectedFile || isConverting) {
        if (!selectedFile) {
            showStatus(
                "Please select a Word document first.",
                "error"
            );
        }

        return;
    }

    const fileToConvert = selectedFile;
    const formData = new FormData();

    // The field name "file" must match upload.single("file")
    // in the Express backend.
    formData.append("file", fileToConvert);

    isConverting = true;
    convertButton.disabled = true;
    removeButton.disabled = true;
    convertButton.textContent = "Converting...";

    showStatus(
        "Uploading your document and converting it to PDF...",
        "success"
    );

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/convert`,
            {
                method: "POST",
                body: formData
            }
        );

        if (!response.ok) {
            let errorMessage = "Conversion failed. Please try again.";

            try {
                const errorData = await response.json();

                if (errorData.message) {
                    errorMessage = errorData.message;
                }
            } catch {
                // Keep the default error message if the response
                // does not contain JSON.
            }

            throw new Error(errorMessage);
        }

        const pdfBlob = await response.blob();

        if (pdfBlob.size === 0) {
            throw new Error(
                "The server returned an empty PDF. Please try again."
            );
        }

        const downloadUrl = URL.createObjectURL(pdfBlob);
        const downloadLink = document.createElement("a");

        const pdfName = fileToConvert.name.replace(
            /\.docx$/i,
            ".pdf"
        );

        downloadLink.href = downloadUrl;
        downloadLink.download = pdfName;

        document.body.appendChild(downloadLink);
        downloadLink.click();
        downloadLink.remove();

        URL.revokeObjectURL(downloadUrl);

        showStatus(
            "Conversion completed. Your PDF download has started.",
            "success"
        );
    } catch (error) {
        console.error("FileNova conversion error:", error);

        if (error instanceof TypeError) {
            showStatus(
                "Could not connect to the backend. Check that the server is running and try again.",
                "error"
            );
        } else {
            showStatus(
                error.message || "Conversion failed. Please try another document.",
                "error"
            );
        }
    } finally {
        isConverting = false;
        convertButton.disabled = !selectedFile;
        removeButton.disabled = false;
        convertButton.textContent = "Convert to PDF";
    }
});

/* =========================
   11. Status messages
========================= */

function showStatus(message, type) {
    statusMessage.textContent = message;
    statusMessage.className = `status-message ${type}`;
}

function clearStatus() {
    statusMessage.textContent = "";
    statusMessage.className = "status-message";
}
