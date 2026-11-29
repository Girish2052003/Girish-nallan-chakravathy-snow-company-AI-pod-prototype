"""Optional authorized local CUDA worker. Requires a compatible preinstalled PyTorch and NVIDIA driver.
No package installation, downloads, user payload execution, network access, or CPU fallback.
The binary classification task is synthetic; no domain or GPU fleet claim follows from this program.
"""
import json, math, sys

def main():
    import torch
    if not torch.cuda.is_available() or torch.cuda.device_count() != 1:
        raise RuntimeError("Exactly one selected CUDA device is required")
    device = torch.device("cuda:0")
    result = {"backend": "CUDA", "deviceCount": 1, "deviceName": torch.cuda.get_device_name(device)}
    if sys.argv[1:] == ["--probe"]:
        a = torch.tensor([[1., 2.], [3., 4.]], device=device)
        b = a @ a
        torch.cuda.synchronize()
        result["check"] = b.cpu().tolist() == [[7., 10.], [15., 22.]]
    elif sys.argv[1:] == ["--train"]:
        raw = sys.stdin.read(65537)
        if len(raw) > 65536:
            raise ValueError("Input limit")
        rows = json.loads(raw)["rows"]
        if len(rows) != 512 or any(len(row) != 3 or not all(isinstance(v, (int, float)) and math.isfinite(v) and abs(v) <= 1 for v in row) or row[2] not in (0, 1) for row in rows):
            raise ValueError("Invalid synthetic training data")
        data = torch.tensor(rows, dtype=torch.float64, device=device)
        x = torch.cat((data[:, :2], torch.ones((len(rows), 1), dtype=torch.float64, device=device)), dim=1)
        y = data[:, 2]
        w = torch.zeros(3, dtype=torch.float64, device=device)
        with torch.no_grad():
            for _ in range(200):
                error = torch.sigmoid(x @ w) - y
                w -= 0.7 * (x.T @ error) / len(rows)
        torch.cuda.synchronize()
        result.update(weights=w.cpu().tolist(), epochs=200)
    else:
        raise ValueError("Use --probe or --train")
    print(json.dumps(result, allow_nan=False))

if __name__ == "__main__":
    main()
