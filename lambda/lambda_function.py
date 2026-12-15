import json
import base64
import boto3
import logging

logger = logging.getLogger()
logger.setLevel(logging.INFO)

rekognition = boto3.client("rekognition", region_name="us-east-1")

MAX_IMAGE_SIZE = 3 * 1024 * 1024

ALLOWED_FORMATS = {
    "image/jpeg": "JPEG",
    "image/png": "PNG"
}


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Allow-Methods": "POST,OPTIONS"
        },
        "body": json.dumps(body)
    }


def lambda_handler(event, context):
    try:
        if event.get("requestContext", {}).get("http", {}).get("method") == "OPTIONS":
            return response(200, {"message": "CORS preflight successful"})

        body = event.get("body")

        if not body:
            return response(400, {"error": "Image data is missing."})

        if event.get("isBase64Encoded"):
            body = base64.b64decode(body)

        if isinstance(body, bytes):
            body = body.decode("utf-8")

        data = json.loads(body)

        image_data = data.get("image")
        image_type = data.get("imageType")
        mode = data.get("mode", "detect")

        if not image_data or not image_type:
            return response(400, {
                "error": "Both image and imageType are required."
            })

        if image_type not in ALLOWED_FORMATS:
            return response(400, {
                "error": "Only JPEG and PNG images are supported."
            })

        if mode not in ["detect", "celebrity"]:
            return response(400, {
                "error": "Invalid mode. Use detect or celebrity."
            })

        try:
            image_bytes = base64.b64decode(
                image_data,
                validate=True
            )
        except Exception:
            return response(400, {
                "error": "Invalid Base64 image data."
            })

        if not image_bytes:
            return response(400, {
                "error": "The uploaded image is empty."
            })

        if len(image_bytes) > MAX_IMAGE_SIZE:
            return response(413, {
                "error": "Image must be 3 MB or smaller."
            })

        if image_type == "image/jpeg" and not image_bytes.startswith(b"\xff\xd8\xff"):
            return response(400, {
                "error": "Invalid JPEG image."
            })

        if image_type == "image/png" and not image_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            return response(400, {
                "error": "Invalid PNG image."
            })

        # MODE 1: FACE DETECTION
        if mode == "detect":

            result = rekognition.detect_faces(
                Image={"Bytes": image_bytes},
                Attributes=["DEFAULT"]
            )

            faces = []

            for index, face in enumerate(
                result.get("FaceDetails", []), start=1
            ):
                box = face.get("BoundingBox", {})

                faces.append({
                    "faceNumber": index,
                    "confidence": round(
                        face.get("Confidence", 0), 2
                    ),
                    "boundingBox": {
                        "left": box.get("Left", 0),
                        "top": box.get("Top", 0),
                        "width": box.get("Width", 0),
                        "height": box.get("Height", 0)
                    },
                    "attributes": {
                        "ageRange": face.get("AgeRange"),
                        "smile": face.get("Smile"),
                        "eyesOpen": face.get("EyesOpen"),
                        "mouthOpen": face.get("MouthOpen"),
                        "eyeglasses": face.get("Eyeglasses"),
                        "sunglasses": face.get("Sunglasses"),
                        "gender": face.get("Gender"),
                        "emotions": face.get("Emotions"),
                        "pose": face.get("Pose"),
                        "quality": face.get("Quality")
                    }
                })

            logger.info(
                "Face detection completed. Faces: %s",
                len(faces)
            )

            return response(200, {
                "success": True,
                "mode": "detect",
                "faceCount": len(faces),
                "faces": faces
            })

        # MODE 2: CELEBRITY RECOGNITION

        result = rekognition.recognize_celebrities(
            Image={"Bytes": image_bytes}
        )

        celebrities = []

        for item in result.get("CelebrityFaces", []):

            celebrity = item.get("Name", {})
            face = item.get("Face", {})
            box = face.get("BoundingBox", {})

            celebrities.append({
                "name": item.get("Name"),
                "confidence": round(
                    item.get("MatchConfidence", 0), 2
                ),
                "celebrityId": item.get("Id"),
                "urls": item.get("Urls", []),
                "boundingBox": {
                    "left": box.get("Left", 0),
                    "top": box.get("Top", 0),
                    "width": box.get("Width", 0),
                    "height": box.get("Height", 0)
                }
            })

        unrecognized_faces = []

        for face in result.get("UnrecognizedFaces", []):
            box = face.get("BoundingBox", {})

            unrecognized_faces.append({
                "confidence": round(
                    face.get("Confidence", 0), 2
                ),
                "boundingBox": {
                    "left": box.get("Left", 0),
                    "top": box.get("Top", 0),
                    "width": box.get("Width", 0),
                    "height": box.get("Height", 0)
                }
            })

        logger.info(
            "Celebrity recognition completed. Matches: %s",
            len(celebrities)
        )

        return response(200, {
            "success": True,
            "mode": "celebrity",
            "celebrityCount": len(celebrities),
            "celebrities": celebrities,
            "unrecognizedFaces": unrecognized_faces
        })

    except Exception:
        logger.exception("Image analysis failed")

        return response(500, {
            "success": False,
            "error": "Image analysis failed. Please try again."
        })

