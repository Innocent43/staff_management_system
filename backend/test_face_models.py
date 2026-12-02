# from app.services.local_face_inference import _load_models

# detection_model, recognition_model, landmarker = _load_models()

# print("Detection input:", detection_model.input(0).shape)
# print("Detection output:", detection_model.output(0).shape)
# print("Recognition input:", recognition_model.input(0).shape)
# print("All face models loaded successfully.")

# landmarker.close()

import sys
import cv2

import numpy as np
import mediapipe as mp

from app.services.local_face_inference import (
    FaceInferenceError,
    _detect_face,
    _load_models,
    _get_five_landmarks,
    _align_face,
    _generate_embedding,
    _compare_embeddings,
    _process_frame,
    _build_face_template,
    _get_face_action_measurements,
    _get_head_pose_angles,
)


def main():
    if len(sys.argv) != 2:
        print("Usage: python test_face_models.py path/to/image.jpg")
        return

    image = cv2.imread(sys.argv[1])

    jaw_open, rotation = _get_face_action_measurements(image)

    pitch, yaw, roll = _get_head_pose_angles(rotation)

    print("Head pitch:", pitch)
    print("Head yaw:", yaw)
    print("Head roll:", roll)

    print("Jaw open score:", jaw_open)
    print("Head rotation shape:", rotation.shape)
    print("Head rotation:\n", rotation)

    _, _, landmarker = _load_models()

    rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)

    mp_image = mp.Image(
    image_format=mp.ImageFormat.SRGB,
    data=rgb_image,
)

    result = landmarker.detect(mp_image)

    if result.face_blendshapes:
        print(
        "Blendshapes:",
        [
            (item.category_name, round(item.score, 3))
            for item in result.face_blendshapes[0]
        ],
    )

    if result.facial_transformation_matrixes:
        print(
        "Face transformation matrix:",
        result.facial_transformation_matrixes[0],
    )

    with open(sys.argv[1], "rb") as image_file:
        image_bytes = image_file.read()

    frames = [
    (image_bytes, "image/jpeg"),
    (image_bytes, "image/jpeg"),
    (image_bytes, "image/jpeg"),
]

    template = _build_face_template(frames)

    print("Template shape:", template.shape)
    print("Template dtype:", template.dtype)
    print("Template norm:", np.linalg.norm(template))

    embedding = _process_frame(
    image_bytes,
    "image/jpeg",
)

    print("Pipeline embedding shape:", embedding.shape)
    print("Pipeline embedding norm:", np.linalg.norm(embedding))

    if image is None:
        print("Could not read the image.")
        return

    landmarker = None

    try:
        _, _, landmarker = _load_models()

        # face_box = _detect_face(image)

        # print("Face detected successfully.")
        # print("Bounding box:", face_box)

        # face_box = _detect_face(image)
        # landmarks = _get_five_landmarks(image)

        # print("Face detected successfully.")
        # print("Bounding box:", face_box)
        # print("Five landmarks:\n", landmarks)


        face_box = _detect_face(image)
        landmarks = _get_five_landmarks(image)
        aligned = _align_face(image)
        embedding = _generate_embedding(aligned)

        similarity = _compare_embeddings(embedding, embedding)

        print("Self-similarity:", similarity)

        print("Embedding shape:", embedding.shape)
        print("Embedding dtype:", embedding.dtype)
        print("Embedding norm:", np.linalg.norm(embedding))

        print("Face detected:", face_box)
        print("Landmarks:", landmarks.shape)
        print("Aligned image:", aligned.shape)
        print("Alignment test passed:", aligned.shape == (128, 128, 3))

    except FaceInferenceError as exc:
        print("Face detection failed:", exc)

    finally:
        if landmarker is not None:
            landmarker.close()


if __name__ == "__main__":
    main()