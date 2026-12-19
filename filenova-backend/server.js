
const express = require("express");
const cors = require("cors");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 3000;

// Allow frontend requests during development.
app.use(cors());

// Keep uploaded files in memory instead of saving them permanently.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 20 * 1024 * 1024,
        files: 1
    },
    fileFilter: (req, file, callback) => {
        const filename = file.originalname.toLowerCase();

        if (filename.endsWith(".docx")) {
            return callback(null, true);
        }

        callback(new Error("Only .docx files are supported."));
    }
});

// Health-check endpoint.
app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "FileNova backend is running."
    });
});

// Word-to-PDF conversion endpoint.
app.post("/api/convert", upload.single("file"), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                status: "error",
                message: "Please upload a DOCX file."
            });
        }

        // Load the package's ES module from CommonJS.
        const { default: docx2pdf } = await import("docx-make-pdf");

        // Convert the uploaded DOCX buffer into a PDF buffer.
        const converter = await docx2pdf(
            { docxBuffer: req.file.buffer },
            {}
        );

        const pdfBuffer = await converter.toBuffer();

        const originalName = req.file.originalname.replace(/\.docx$/i, "");
        const safeName = originalName.replace(/[^\w.-]+/g, "_");
        const downloadName = `${safeName || "converted-document"}.pdf`;

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${downloadName}"`
        );
        res.setHeader("Content-Length", pdfBuffer.length);

        return res.send(pdfBuffer);
    } catch (error) {
        next(error);
    }
});

// Handle upload errors and conversion errors.
app.use((error, req, res, next) => {
    console.error("FileNova error:", error.message);

    if (error instanceof multer.MulterError) {
        const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;

        return res.status(status).json({
            status: "error",
            message:
                error.code === "LIMIT_FILE_SIZE"
                    ? "File size must not exceed 20 MB."
                    : "The upload could not be processed."
        });
    }

    res.status(500).json({
        status: "error",
        message: "Conversion failed. Please try another DOCX file."
    });
});

app.listen(PORT, () => {
    console.log(`FileNova backend running at http://localhost:${PORT}`);
});
