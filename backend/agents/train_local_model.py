# =============================================================================
# SocraticKid — Script huấn luyện Local Intent Classification Model (Tầng 1.5)
#
# Mục tiêu: Huấn luyện mô hình TF-IDF + Logistic Regression để phân loại
# ý định (intent) của học sinh mà KHÔNG cần gọi Gemini API.
#
# Cách dùng: python train_local_model.py
# Output:    local_orchestrator.pkl (trong cùng thư mục agents/)
#
# Phân loại 4 intent:
#   - SAFETY            : Chào hỏi, ngoài lề, không phù hợp
#   - SCAFFOLDING       : Hỏi bài, nộp đáp án, cần gợi ý từng bước
#   - KNOWLEDGE_TRACING : Hỏi khái niệm, lý thuyết, ôn tập
#   - MISCONCEPTION     : Câu trả lời sai logic, nhầm bước tính toán
# =============================================================================

import os
import sys
import pathlib
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score, StratifiedKFold
from sklearn.metrics import classification_report
import joblib

# ─── Đường dẫn ────────────────────────────────────────────────────────────────
HERE        = pathlib.Path(__file__).parent
DATA_PATH   = HERE / "intent_data.csv"
MODEL_PATH  = HERE / "local_orchestrator.pkl"


def load_data():
    """Đọc và validate dữ liệu huấn luyện."""
    if not DATA_PATH.exists():
        print(f"[ERROR] Không tìm thấy file dataset: {DATA_PATH}")
        sys.exit(1)

    df = pd.read_csv(DATA_PATH, encoding="utf-8").dropna()
    df.columns = df.columns.str.strip()

    valid_labels = {"SAFETY", "SCAFFOLDING", "KNOWLEDGE_TRACING", "MISCONCEPTION"}
    df = df[df["label"].isin(valid_labels)]

    print(f"[Dataset] Đọc thành công {len(df)} mẫu.")
    print(df["label"].value_counts().to_string())
    return df["text"].tolist(), df["label"].tolist()


def build_pipeline():
    """
    Pipeline học máy: TF-IDF (bigram, bỏ accent chuẩn hóa) + Logistic Regression.
    Dùng Logistic Regression thay vì Naive Bayes vì cho xác suất (predict_proba)
    hiệu chỉnh tốt hơn, giúp ngưỡng confidence 75% đáng tin cậy hơn.
    """
    return Pipeline([
        ("tfidf", TfidfVectorizer(
            ngram_range=(1, 2),        # Unigram + Bigram
            min_df=1,                  # Giữ lại cả từ xuất hiện ít (dataset nhỏ)
            max_df=0.95,               # Bỏ từ quá phổ biến (xuất hiện > 95% câu)
            sublinear_tf=True,         # Dùng log TF để giảm dominance của từ lặp nhiều
            analyzer="word",
        )),
        ("clf", LogisticRegression(
            max_iter=1000,
            C=2.0,                     # Regularization: C cao hơn → fit chặt hơn với data nhỏ
            solver="lbfgs",
            random_state=42,
        )),
    ])


def evaluate(pipeline, X, y):
    """Đánh giá model bằng Stratified K-Fold Cross Validation (5 fold)."""
    print("\n[Đánh giá] Chạy 5-Fold Cross Validation...")
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    scores = cross_val_score(pipeline, X, y, cv=cv, scoring="accuracy")
    print(f"  Độ chính xác trung bình : {scores.mean() * 100:.1f}%")
    print(f"  Độ lệch chuẩn           : ±{scores.std() * 100:.1f}%")
    return scores.mean()


def train_and_save():
    X, y = load_data()
    pipeline = build_pipeline()

    mean_acc = evaluate(pipeline, X, y)
    if mean_acc < 0.70:
        print(f"\n[WARNING] Độ chính xác {mean_acc:.1%} < 70% — cân nhắc thêm dữ liệu.")
    else:
        print(f"\n[OK] Độ chính xác đạt {mean_acc:.1%} — đủ tiêu chuẩn triển khai.")

    # Huấn luyện lại trên TOÀN BỘ dataset (không split)
    print("\n[Training] Huấn luyện trên toàn bộ dataset...")
    pipeline.fit(X, y)

    # Báo cáo chi tiết theo từng intent
    y_pred = pipeline.predict(X)
    print("\n[Report - Training Set]")
    print(classification_report(y, y_pred, target_names=sorted(set(y)), zero_division=0))

    # Test nhanh 5 câu mẫu
    test_samples = [
        ("chào thầy ạ",                        "SAFETY"),
        ("em bí rồi thầy ơi giúp em với",      "SCAFFOLDING"),
        ("phân số là gì thầy ơi",              "KNOWLEDGE_TRACING"),
        ("em lấy 1/2 cộng 1/3 bằng 2/5",       "MISCONCEPTION"),
        ("mẫu số chung là gì vậy thầy",        "KNOWLEDGE_TRACING"),
    ]
    print("\n[Smoke Test] Kiểm tra nhanh 5 câu mẫu:")
    all_pass = True
    for text, expected in test_samples:
        proba = pipeline.predict_proba([text])[0]
        idx   = proba.argmax()
        label = pipeline.classes_[idx]
        conf  = proba[idx]
        ok    = "✅" if label == expected else "❌"
        if label != expected:
            all_pass = False
        print(f"  {ok} '{text[:45]}'")
        print(f"      Dự đoán: {label} ({conf:.1%})  |  Kỳ vọng: {expected}")

    if all_pass:
        print("\n✅ Tất cả 5 câu smoke test đều đúng!")
    else:
        print("\n⚠️  Có câu smoke test sai — kiểm tra lại dataset.")

    # Lưu model
    joblib.dump(pipeline, MODEL_PATH)
    size_kb = MODEL_PATH.stat().st_size / 1024
    print(f"\n✅ Đã lưu model → {MODEL_PATH}  ({size_kb:.1f} KB)")
    print("   Sẵn sàng tích hợp vào OrchestratorAgent (Tầng 1.5).")


if __name__ == "__main__":
    train_and_save()
