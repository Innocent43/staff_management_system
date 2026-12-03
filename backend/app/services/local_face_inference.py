from functools import lru_cache
from pathlib import Path
import logging

import io
import cv2
import mediapipe as mp
import numpy as np
from openvino import Core

from PIL import Image, UnidentifiedImageError


logger = logging.getLogger(__name__)

MODEL_DIR = (
    Path(__file__).resolve().parents[2]
    / "models"
    / "face"
)

FACE_DETECTION_MODEL = MODEL_DIR / "face-detection-retail-0004.xml"
FACE_REIDENTIFICATION_MODEL = MODEL_DIR / "face-reidentification-retail-0095.xml"
FACE_LANDMARKER_MODEL = MODEL_DIR / "face_landmarker.task"


class FaceInferenceError(Exception):
    """Raised when local face processing fails."""
_LANDMARKER = None


@lru_cache(maxsize=1)
def _load_models():
    """Load and cache the local face inference models."""
    global _LANDMARKER

    required_models = (
        FACE_DETECTION_MODEL,
        FACE_REIDENTIFICATION_MODEL,
        FACE_LANDMARKER_MODEL,
    )

    for model_path in required_models:
        if not model_path.is_file():
            raise FaceInferenceError(
                f"Required face model is missing: {model_path.name}"
            )

    try:
        core = Core()

        detection_model = core.read_model(
            str(FACE_DETECTION_MODEL)
        )
        detection_compiled = core.compile_model(
            detection_model,
            "CPU",
        )

        recognition_model = core.read_model(
            str(FACE_REIDENTIFICATION_MODEL)
        )
        recognition_compiled = core.compile_model(
            recognition_model,
            "CPU",
        )

        base_options = mp.tasks.BaseOptions(
            model_asset_path=str(FACE_LANDMARKER_MODEL)
        )

        landmark_options = mp.tasks.vision.FaceLandmarkerOptions(
            base_options=base_options,
            running_mode=mp.tasks.vision.RunningMode.IMAGE,
            num_faces=1,
            output_face_blendshapes=True,
            output_facial_transformation_matrixes=True,
        )

        landmarker = mp.tasks.vision.FaceLandmarker.create_from_options(
            landmark_options
        )

        _LANDMARKER = landmarker

    except Exception as exc:
        raise FaceInferenceError(
            "Could not initialize local face inference models."
        ) from exc

    return detection_compiled, recognition_compiled, landmarker




def _validate_frames(
    frames: list[tuple[bytes, str]],
) -> None:
    """Validate uploaded face frames before processing."""

    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp",
    }

    if not 4 <= len(frames) <= 8:
        raise FaceInferenceError(
            "Between 4 and 8 face frames are required."
        )

    total_size = 0

    for capture, content_type in frames:
        if not capture or content_type not in allowed_types:
            raise FaceInferenceError("Invalid face image.")

        total_size += len(capture)

    if total_size > 5 * 1024 * 1024:
        raise FaceInferenceError("Face images exceed the size limit.")




def _decode_frame(
    capture: bytes,
    content_type: str,
) -> np.ndarray:
    """Validate image metadata before decoding into an OpenCV BGR image."""

    allowed_types = {
        "image/jpeg": "JPEG",
        "image/png": "PNG",
        "image/webp": "WEBP",
    }

    expected_format = allowed_types.get(content_type)

    if not capture or expected_format is None:
        raise FaceInferenceError("Invalid face image.")

    try:
        # Read image metadata before allocating the full decoded image.
        with Image.open(io.BytesIO(capture)) as image:
            if image.format != expected_format:
                raise FaceInferenceError("Image format does not match its content type.")

            width, height = image.size

            if width < 100 or height < 100:
                raise FaceInferenceError("Face image resolution is too low.")

            if width * height > 25_000_000:
                raise FaceInferenceError("Face image resolution is too large.")

            if getattr(image, "n_frames", 1) != 1:
                raise FaceInferenceError("Animated images are not supported.")

            image.verify()

        # Decode only after the metadata and file structure checks pass.
        image_array = np.frombuffer(capture, dtype=np.uint8)
        decoded = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

    except FaceInferenceError:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise FaceInferenceError("Could not decode face image.") from exc

    if decoded is None:
        raise FaceInferenceError("Could not decode face image.")

    return decoded





def _detect_face(image: np.ndarray) -> tuple[int, int, int, int]:
    """Detect exactly one face and return its bounding box."""

    detection_model, _, _ = _load_models()

    height, width = image.shape[:2]

    resized = cv2.resize(image, (300, 300))
    input_tensor = np.expand_dims(
        resized.transpose(2, 0, 1),
        axis=0,
    )

    results = detection_model(input_tensor)
    detections = next(iter(results.values()))[0, 0]

    faces = []

    for detection in detections:
        confidence = float(detection[2])

        if confidence < 0.7:
            continue

        x_min = max(0, int(detection[3] * width))
        y_min = max(0, int(detection[4] * height))
        x_max = min(width, int(detection[5] * width))
        y_max = min(height, int(detection[6] * height))

        if x_max > x_min and y_max > y_min:
            faces.append((x_min, y_min, x_max, y_max))

    if len(faces) != 1:
        raise FaceInferenceError(
            "The image must contain exactly one clearly visible face."
        )

    return faces[0]



def _get_five_landmarks(image: np.ndarray) -> np.ndarray:
    """Extract five facial landmarks using MediaPipe."""

    _, _, landmarker = _load_models()

    height, width = image.shape[:2]

    rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

    mp_image = mp.Image(
        image_format=mp.ImageFormat.SRGB,
        data=rgb_image,
    )

    result = landmarker.detect(mp_image)

    if len(result.face_landmarks) != 1:
        raise FaceInferenceError(
            "Could not locate exactly one face for alignment."
        )

    points = result.face_landmarks[0]

    left_eye = np.mean(
        [[points[i].x * width, points[i].y * height]
         for i in (33, 133)],
        axis=0,
    )

    right_eye = np.mean(
        [[points[i].x * width, points[i].y * height]
         for i in (362, 263)],
        axis=0,
    )

    nose = np.array([
        points[1].x * width,
        points[1].y * height,
    ])

    left_mouth = np.array([
        points[61].x * width,
        points[61].y * height,
    ])

    right_mouth = np.array([
        points[291].x * width,
        points[291].y * height,
    ])

    return np.array([
        left_eye,
        right_eye,
        nose,
        left_mouth,
        right_mouth,
    ], dtype=np.float32)



def _get_face_action_measurements(
    image: np.ndarray,
) -> tuple[float, np.ndarray]:
    """Extract mouth-opening score and head rotation from one face."""

    _, _, landmarker = _load_models()

    rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

    mp_image = mp.Image(
        image_format=mp.ImageFormat.SRGB,
        data=rgb_image,
    )

    result = landmarker.detect(mp_image)

    if len(result.face_landmarks) != 1:
        raise FaceInferenceError(
            "Could not locate exactly one face for challenge verification."
        )

    if not result.face_blendshapes or not result.facial_transformation_matrixes:
        raise FaceInferenceError(
            "Could not extract face movement measurements."
        )

    blendshapes = {
        item.category_name: item.score
        for item in result.face_blendshapes[0]
    }

    jaw_open = float(blendshapes.get("jawOpen", 0.0))

    transformation = np.asarray(
        result.facial_transformation_matrixes[0],
        dtype=np.float32,
    )

    rotation = transformation[:3, :3]

    if not np.all(np.isfinite(rotation)):
        raise FaceInferenceError("Invalid head rotation measurements.")

    return jaw_open, rotation



def _get_head_pose_angles(
    rotation: np.ndarray,
) -> tuple[float, float, float]:
    """Convert a head rotation matrix into Euler angles in degrees."""

    if rotation.shape != (3, 3) or not np.all(np.isfinite(rotation)):
        raise FaceInferenceError("Invalid head rotation matrix.")

    decomposition = cv2.RQDecomp3x3(rotation)

    angles = np.asarray(decomposition[0]).flatten()

    if angles.size != 3 or not np.all(np.isfinite(angles)):
        raise FaceInferenceError("Could not calculate head pose angles.")

    pitch, yaw, roll = map(float, angles)

    return pitch, yaw, roll



def _measure_face_sequence(
    frames: list[tuple[bytes, str]],
) -> list[tuple[float, float, float, float]]:
    """Collect head pose and mouth measurements from multiple frames."""

    _validate_frames(frames)

    measurements = []

    for capture, content_type in frames:
        image = _decode_frame(capture, content_type)

        _detect_face(image)

        jaw_open, rotation = _get_face_action_measurements(image)

        pitch, yaw, roll = _get_head_pose_angles(rotation)

        measurements.append(
            (pitch, yaw, roll, jaw_open)
        )

    return measurements



def _align_face(image: np.ndarray,landmarks: np.ndarray | None = None,) -> np.ndarray:
    """Align a face to the recognition model's 128x128 input."""

    if landmarks is None:
        landmarks = _get_five_landmarks(image)

    reference_points = np.array(
        [
            [0.31556875, 0.46157411],
            [0.68262292, 0.46157411],
            [0.50026250, 0.64050536],
            [0.34947188, 0.82469196],
            [0.65343646, 0.82469196],
        ],
        dtype=np.float32,
    ) * 128

    transform, _ = cv2.estimateAffinePartial2D(
        landmarks,
        reference_points,
        method=cv2.LMEDS,
    )

    if transform is None:
        raise FaceInferenceError("Could not align face.")

    aligned = cv2.warpAffine(
        image,
        transform,
        (128, 128),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
    )

    return aligned




def _generate_embedding(aligned_face: np.ndarray) -> np.ndarray:
    """Generate a normalized 256-dimensional face embedding."""

    _, recognition_model, _ = _load_models()

    if aligned_face.shape != (128, 128, 3):
        raise FaceInferenceError("Invalid aligned face dimensions.")

    # Convert HWC image layout to the model's NCHW tensor layout.
    input_tensor = np.expand_dims(
        aligned_face.astype(np.float32).transpose(2, 0, 1),
        axis=0,
    )

    results = recognition_model(input_tensor)
    embedding = next(iter(results.values())).reshape(-1)

    # Reject invalid model output before storing or comparing it.
    if embedding.shape != (256,) or not np.all(np.isfinite(embedding)):
        raise FaceInferenceError("Invalid face embedding.")

    # L2 normalization makes cosine comparisons consistent.
    norm = np.linalg.norm(embedding)

    if norm <= 1e-12:
        raise FaceInferenceError("Face embedding has zero magnitude.")

    return (embedding / norm).astype(np.float32)



def _compare_embeddings(
    first: np.ndarray,
    second: np.ndarray,
) -> float:
    """Calculate cosine similarity between two face embeddings."""

    if first.shape != (256,) or second.shape != (256,):
        raise FaceInferenceError("Invalid face embedding dimensions.")

    if not np.all(np.isfinite(first)) or not np.all(np.isfinite(second)):
        raise FaceInferenceError("Face embeddings contain invalid values.")

    first_norm = np.linalg.norm(first)
    second_norm = np.linalg.norm(second)

    if first_norm <= 1e-12 or second_norm <= 1e-12:
        raise FaceInferenceError("Face embedding has zero magnitude.")

    similarity = np.dot(first, second) / (first_norm * second_norm)

    return float(np.clip(similarity, -1.0, 1.0))




def _process_frame(
    capture: bytes,
    content_type: str,
) -> np.ndarray:
    """Decode, validate, align, and generate an embedding for one frame."""

    image = _decode_frame(capture, content_type)

    _detect_face(image)

    landmarks = _get_five_landmarks(image)

    aligned_face = _align_face(image, landmarks)

    return _generate_embedding(aligned_face)




def _build_face_template(
    frames: list[tuple[bytes, str]],
) -> np.ndarray:
    """Build one face template from multiple captured frames."""

    _validate_frames(frames)

    embeddings = [
        _process_frame(capture, content_type)
        for capture, content_type in frames
    ]

    # Average the embeddings to create a more stable template.
    average_embedding = np.mean(
        np.stack(embeddings),
        axis=0,
    )

    # Normalize the averaged template to unit length.
    norm = np.linalg.norm(average_embedding)

    if norm <= 1e-12:
        raise FaceInferenceError("Could not generate a valid face template.")

    return (average_embedding / norm).astype(np.float32)





# Provisional movement thresholds. These must be calibrated with real
# webcam captures before production use.
MIN_HEAD_TURN_DEGREES = 12.0
MIN_JAW_OPEN_DELTA = 0.12

VALID_CHALLENGE_ACTIONS = {
    "turn_left",
    "turn_right",
    "open_mouth",
}


def _validate_challenge(
    measurements: list[tuple[float, float, float, float]],
    expected_action: str,
) -> None:
    """Check that the captured sequence contains the requested movement."""

    if expected_action not in VALID_CHALLENGE_ACTIONS:
        raise FaceInferenceError("Invalid face challenge action.")

    if len(measurements) < 4:
        raise FaceInferenceError("Insufficient frames for challenge verification.")

    # The first two frames establish the employee's neutral position.
    neutral_frames = measurements[:2]

    # Remaining frames should contain the requested movement.
    action_frames = measurements[2:]

    neutral_yaw = float(np.median([frame[1] for frame in neutral_frames]))
    action_yaw = float(np.median([frame[1] for frame in action_frames]))

    neutral_jaw = float(np.median([frame[3] for frame in neutral_frames]))
    action_jaw = float(np.median([frame[3] for frame in action_frames]))

    yaw_delta = action_yaw - neutral_yaw
    jaw_delta = action_jaw - neutral_jaw

    logger.warning(
    "Face challenge diagnostics: action=%s neutral_yaw=%.2f "
    "action_yaw=%.2f yaw_delta=%.2f neutral_jaw=%.3f "
    "action_jaw=%.3f jaw_delta=%.3f measurements=%s",
    expected_action,
    neutral_yaw,
    action_yaw,
    yaw_delta,
    neutral_jaw,
    action_jaw,
    jaw_delta,
    measurements,
)

    if expected_action == "open_mouth":
        if jaw_delta < MIN_JAW_OPEN_DELTA:
            raise FaceInferenceError(
                "The requested mouth movement was not detected."
            )

    elif expected_action == "turn_left":
        # Direction mapping is provisional and requires webcam calibration.
        if yaw_delta > -MIN_HEAD_TURN_DEGREES:
            raise FaceInferenceError(
                "The requested head movement was not detected."
            )

    elif expected_action == "turn_right":
        # Direction mapping is provisional and requires webcam calibration.
        if yaw_delta < MIN_HEAD_TURN_DEGREES:
            raise FaceInferenceError(
                "The requested head movement was not detected."
            )


def _build_neutral_template(
    frames: list[tuple[bytes, str]],
) -> np.ndarray:
    """Build a face template using only the two neutral frames."""

    embeddings = [
        _process_frame(capture, content_type)
        for capture, content_type in frames[:2]
    ]

    average = np.mean(np.stack(embeddings), axis=0)
    norm = np.linalg.norm(average)

    if norm <= 1e-12:
        raise FaceInferenceError("Could not generate a valid face template.")

    return (average / norm).astype(np.float32)


def generate_enrollment_template(
    frames: list[tuple[bytes, str]],
    challenge_id: str,
    expected_action: str,
) -> bytes:
    """Validate enrollment challenge and return an encrypted-ready template."""

    _validate_frames(frames)

    if not challenge_id:
        raise FaceInferenceError("Invalid face challenge.")

    measurements = _measure_face_sequence(frames)
    _validate_challenge(measurements, expected_action)

    template = _build_neutral_template(frames)

    # Store the 256 float32 values as 1,024 bytes.
    return template.astype("<f4").tobytes()


def verify_attendance_face(
    frames: list[tuple[bytes, str]],
    enrolled_template: bytes,
    challenge_id: str,
    expected_action: str,
) -> bool:
    """Validate attendance challenge and compare against enrolled template."""

    _validate_frames(frames)

    if not challenge_id:
        raise FaceInferenceError("Invalid face challenge.")

    if not enrolled_template or len(enrolled_template) != 256 * 4:
        raise FaceInferenceError("Invalid enrolled face template.")

    measurements = _measure_face_sequence(frames)
    _validate_challenge(measurements, expected_action)

    enrolled_embedding = np.frombuffer(
        enrolled_template,
        dtype="<f4",
    ).copy()

    if not np.all(np.isfinite(enrolled_embedding)):
        raise FaceInferenceError("Invalid enrolled face template.")

    current_embedding = _build_neutral_template(frames)

    similarity = _compare_embeddings(
        current_embedding,
        enrolled_embedding,
    )

    # This threshold is provisional; it requires genuine/impostor testing.
    return similarity >= 0.5



def close_local_face_models() -> None:
    """Release cached MediaPipe resources during application shutdown."""

    global _LANDMARKER

    try:
        if _LANDMARKER is not None:
            _LANDMARKER.close()
            _LANDMARKER = None
    finally:
        _load_models.cache_clear()