# FaceDetect AI – AWS Face Detection & Celebrity Recognition

An AWS-powered web application that analyzes uploaded images using Amazon Rekognition. It supports face detection and celebrity recognition through a simple web interface.

## Project Features

- Face detection in uploaded images.
- Celebrity recognition.
- Face count and confidence scores.
- Face bounding-box coordinates.
- Facial attributes such as smile, emotions, pose and image quality.
- JPEG and PNG image validation.
- Maximum image size of 3 MB.
- Input validation and error handling.
- CORS support for browser requests.

## AWS Architecture

1. **Amazon S3** – Hosts the frontend website files.
2. **Amazon API Gateway** – Receives frontend API requests.
3. **AWS Lambda** – Processes images using Python.
4. **Amazon Rekognition** – Performs face detection and celebrity recognition.
5. **Amazon CloudWatch** – Stores Lambda execution logs.

## Technology Stack

- HTML
- CSS
- JavaScript
- Python 3.12
- Amazon S3
- AWS Lambda
- Amazon API Gateway
- Amazon Rekognition
- Amazon CloudWatch

## API Endpoint

`https://0z1rhzzqrb.execute-api.us-east-1.amazonaws.com/detect`

HTTP Method: POST

### Request Format

```json
{
  "image": "BASE64_ENCODED_IMAGE",
  "imageType": "image/jpeg",
  "mode": "detect"
}
```

Supported modes:

- `detect` – Detects faces and returns facial attributes.
- `celebrity` – Attempts to recognize celebrities in the image.

## Project Structure

```text
FaceDetectionWebsite/
│
├── index.html
├── style.css
├── script.js
├── lambda/
│   └── lambda_function.py
└── README.md
```

## Lambda Function

The Lambda function validates the uploaded image, decodes Base64 data and sends it to Amazon Rekognition.

It returns JSON responses containing detection results or celebrity recognition results.

## Region

AWS Region: `us-east-1` (US East – N. Virginia)

## Important Security Note

The API endpoint and architecture are documented for project demonstration. Do not publish AWS access keys, secret keys, passwords, or other credentials in this repository.

## Disclaimer

Celebrity recognition results are not guaranteed to identify every person in an image.
