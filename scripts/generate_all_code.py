# -*- coding: utf-8 -*-
import os
import re

workspace = r"d:\Document\SocraticKid"
output_file = os.path.join(workspace, "docs", "all_code.md")

EXCLUDE_DIRS = {'.git', 'node_modules', '.next', '__pycache__', '.venv', 'venv', '.vscode'}
EXCLUDE_EXTS = {'.tsbuildinfo', '.ico', '.png', '.jpg', '.jpeg', '.lock', '.webp'}
EXCLUDE_FILES = {'package-lock.json', 'all_code.md', 'generate_all_code.py'}

def get_language(filepath):
    name = os.path.basename(filepath).lower()
    ext = os.path.splitext(filepath)[1].lower()
    mapping = {
        '.py': 'python',
        '.ts': 'typescript',
        '.tsx': 'tsx',
        '.js': 'javascript',
        '.mjs': 'javascript',
        '.json': 'json',
        '.css': 'css',
        '.prisma': 'prisma',
        '.sql': 'sql',
        '.md': 'markdown',
        '.svg': 'xml',
        '.txt': 'text',
        '.gitignore': 'gitignore'
    }
    if name == 'dockerfile':
        return 'dockerfile'
    if name.startswith('.env'):
        return 'bash'
    return mapping.get(ext, 'text')

def make_anchor(path_str):
    clean = re.sub(r'[^a-zA-Z0-9_-]', '-', path_str)
    clean = re.sub(r'-+', '-', clean).strip('-')
    return f"file-{clean.lower()}"

def categorize(rel_path):
    rel = rel_path.replace('\\', '/')
    if rel.startswith('backend/'):
        if rel.startswith('backend/routes/'):
            return ('1. Backend', '1.3 Backend Routes (FastAPI)')
        elif rel.startswith('backend/agents/'):
            return ('1. Backend', '1.4 AI Agents & Prompts')
        elif any(k in rel for k in ['main.py', 'auth.py', 'database.py']):
            return ('1. Backend', '1.2 Backend Core & Database')
        else:
            return ('1. Backend', '1.1 Backend Cấu hình & Môi trường')
    elif rel.startswith('frontend/'):
        if rel.startswith('frontend/prisma/'):
            return ('2. Frontend', '2.2 Cơ sở dữ liệu & Prisma ORM')
        elif rel.startswith('frontend/lib/'):
            return ('2. Frontend', '2.3 Thư viện & Tiện ích (Lib / Utils)')
        elif rel.startswith('frontend/app/api/'):
            return ('2. Frontend', '2.9 Next.js API Routes & Proxy')
        elif rel.startswith('frontend/app/components/'):
            return ('2. Frontend', '2.5 UI Components dùng chung')
        elif rel.startswith('frontend/app/learn/'):
            return ('2. Frontend', '2.6 Module Học tập tương tác Socratic (Learn)')
        elif rel.startswith('frontend/app/admin/'):
            return ('2. Frontend', '2.8 Trang Quản trị & Thử nghiệm (Admin)')
        elif rel.startswith('frontend/app/login/') or rel.startswith('frontend/app/onboarding/') or rel.startswith('frontend/app/parent/'):
            return ('2. Frontend', '2.7 Xác thực, Khảo sát & Phụ huynh')
        elif rel.startswith('frontend/app/'):
            return ('2. Frontend', '2.4 App Layout & Global Pages')
        elif rel.startswith('frontend/assets/') or rel.startswith('frontend/public/'):
            return ('2. Frontend', '2.10 Assets, Animation Lottie & Icons')
        else:
            return ('2. Frontend', '2.1 Cấu hình Frontend Next.js')
    elif rel.startswith('scripts/'):
        return ('3. Scripts & Công cụ', '3.1 Scripts Tự động hóa')
    elif rel.startswith('docs/'):
        return ('4. Tài liệu & Quy hoạch', '4.1 Tài liệu Dự án & Kiến trúc')
    else:
        return ('5. Khác', '5.1 Tệp cấu hình gốc')

# Gather files
files_info = []
for root, dirs, files in os.walk(workspace):
    dirs[:] = [d for d in sorted(dirs) if d not in EXCLUDE_DIRS]
    for file in sorted(files):
        if file in EXCLUDE_FILES or (file.startswith('.env') and not file.endswith('.example')):
            continue
        ext = os.path.splitext(file)[1].lower()
        if ext in EXCLUDE_EXTS:
            continue
        full_path = os.path.join(root, file)
        rel_path = os.path.relpath(full_path, workspace).replace('\\', '/')
        
        try:
            with open(full_path, 'r', encoding='utf-8', errors='replace') as f:
                content = f.read()
        except Exception as e:
            content = f"Error reading file: {e}"
            
        lines = content.count('\n') + (1 if content else 0)
        size = len(content.encode('utf-8'))
        major_cat, sub_cat = categorize(rel_path)
        
        files_info.append({
            'rel_path': rel_path,
            'full_path': full_path,
            'content': content,
            'lines': lines,
            'size': size,
            'lang': get_language(rel_path),
            'major_cat': major_cat,
            'sub_cat': sub_cat,
            'anchor': make_anchor(rel_path)
        })

def sort_key(item):
    major = item['major_cat']
    sub = item['sub_cat']
    m_num = re.match(r'^(\d+)', major)
    m_val = int(m_num.group(1)) if m_num else 99
    s_nums = re.findall(r'\d+', sub)
    s_vals = tuple(int(x) for x in s_nums) if s_nums else (99,)
    return (m_val, s_vals, item['rel_path'])

# Sort files logically by category then rel_path
files_info.sort(key=sort_key)

total_files = len(files_info)
total_lines = sum(x['lines'] for x in files_info)
total_bytes = sum(x['size'] for x in files_info)

with open(output_file, 'w', encoding='utf-8') as out:
    out.write("# Toàn Bộ Mã Nguồn & Cấu Hình Dự Án SocraticKid\n\n")
    out.write("> **Tài liệu tổng hợp toàn bộ mã nguồn của dự án SocraticKid.**  \n")
    out.write(f"> - **Tổng số tệp:** {total_files} files\n")
    out.write(f"> - **Tổng số dòng mã:** {total_lines:,} lines\n")
    out.write(f"> - **Dung lượng mã nguồn:** {total_bytes / 1024:.2f} KB\n")
    out.write("> - **Công nghệ cốt lõi:** Next.js (App Router), TypeScript, Tailwind CSS, FastAPI, Python 3.11, PostgreSQL (Neon), Prisma ORM, NextAuth, Google Gemini AI (1.5 Flash / Pro).\n\n")
    out.write("---\n\n")
    
    # Table of Contents
    out.write("## 📑 Mục Lục Các Tệp Mã Nguồn\n\n")
    
    current_major = None
    current_sub = None
    for item in files_info:
        if item['major_cat'] != current_major:
            current_major = item['major_cat']
            out.write(f"\n### {current_major}\n\n")
        if item['sub_cat'] != current_sub:
            current_sub = item['sub_cat']
            out.write(f"#### {current_sub}\n\n")
        
        size_str = f"{item['size'] / 1024:.1f} KB" if item['size'] >= 1024 else f"{item['size']} B"
        out.write(f"- [{item['rel_path']}](#{item['anchor']}) — `{item['lang']}` | {item['lines']} dòng | {size_str}\n")
    
    out.write("\n---\n\n")
    out.write("## 💻 Chi Tiết Nội Dung Từng Tệp\n\n")
    
    current_major = None
    current_sub = None
    for idx, item in enumerate(files_info, 1):
        if item['major_cat'] != current_major:
            current_major = item['major_cat']
            out.write(f"\n# {current_major}\n\n")
        if item['sub_cat'] != current_sub:
            current_sub = item['sub_cat']
            out.write(f"## {current_sub}\n\n")
            
        out.write(f'<a id="{item["anchor"]}"></a>\n\n')
        out.write(f"### {idx}. `{item['rel_path']}`\n\n")
        size_str = f"{item['size'] / 1024:.2f} KB" if item['size'] >= 1024 else f"{item['size']} bytes"
        out.write(f"- **Vị trí tệp:** `{item['rel_path']}`\n")
        out.write(f"- **Ngôn ngữ / Định dạng:** `{item['lang']}`\n")
        out.write(f"- **Số dòng:** {item['lines']:,} dòng\n")
        out.write(f"- **Dung lượng:** {size_str}\n\n")
        
        # Calculate dynamic backtick fence
        fence_len = 3
        while ('`' * fence_len) in item['content']:
            fence_len += 1
        fence = '`' * fence_len
        
        out.write(f"{fence}{item['lang']}\n")
        out.write(item['content'])
        if not item['content'].endswith('\n'):
            out.write('\n')
        out.write(f"{fence}\n\n")
        out.write("[⬆ Về mục lục](#-mục-lục-các-tệp-mã-nguồn)\n\n")
        out.write("---\n\n")

print(f"Successfully generated {output_file} with {total_files} files, {total_lines} lines.")
