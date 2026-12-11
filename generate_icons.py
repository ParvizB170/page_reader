import os
from PIL import Image, ImageDraw

sizes = [16, 32, 48, 128, 256, 512]
os.makedirs("extension/icons", exist_ok=True)

for size in sizes:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    padding = max(1, size // 16)
    corner_radius = max(2, size // 6)
    draw.rounded_rectangle(
        [padding, padding, size - padding, size - padding],
        radius=corner_radius,
        fill=(26, 115, 232, 255)
    )
    
    body_x0 = int(size * 0.22)
    body_x1 = int(size * 0.38)
    body_y0 = int(size * 0.35)
    body_y1 = int(size * 0.65)
    
    draw.rectangle([body_x0, body_y0, body_x1, body_y1], fill=(255, 255, 255, 255))
    
    cone_pts = [
        (body_x1, body_y0),
        (int(size * 0.62), int(size * 0.25)),
        (int(size * 0.62), int(size * 0.75)),
        (body_x1, body_y1)
    ]
    draw.polygon(cone_pts, fill=(255, 255, 255, 255))
    
    if size >= 32:
        line_width = max(1, size // 32)
        wave1_box = [int(size * 0.68), int(size * 0.32), int(size * 0.80), int(size * 0.68)]
        draw.arc(wave1_box, start=-50, end=50, fill=(255, 255, 255, 255), width=line_width)
        
        if size >= 48:
            wave2_box = [int(size * 0.72), int(size * 0.20), int(size * 0.90), int(size * 0.80)]
            draw.arc(wave2_box, start=-50, end=50, fill=(255, 255, 255, 255), width=line_width)

    img.save(f"extension/icons/icon{size}.png")
    print(f"Generated icon{size}.png")

print("All icons generated successfully.")
