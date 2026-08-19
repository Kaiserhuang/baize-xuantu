#!/usr/bin/env bash
# 启动 Semantica Explorer 后端（白泽玄图 baize-xuantu 数据管线）
# 用法: bash scripts/start-backend.sh
set -e

# 受管 Python 运行时（固定到绝对路径，避免污染用户环境）
PY="C:/Users/KAISER/.workbuddy/binaries/python/versions/3.13.12/python.exe"

# Semantica 引擎位置（上游仓库克隆）
SEMANTICA="D:/workspace/semantica"

# 本地最小依赖目录（见下方说明）
DEPS="$SEMANTICA/.deps"

# 本地演示补丁：context/__init__.py 把重依赖(scipy/sklearn/torch)包进 try/except，
# 仅保留 Explorer 内存图谱所需的 ContextGraph / EntityLinker。
# 注意：该补丁未提交，pull 上游后会失效，需重新应用。

export PYTHONPATH="$SEMANTICA;$DEPS"
export SEMANTICA_ALLOW_ANONYMOUS=true   # 本地免鉴权；生产环境请删除此行并配置密钥

echo ">>> 启动 Semantica Explorer @ http://localhost:8000"
echo ">>> PYTHONPATH=$PYTHONPATH"
cd "$SEMANTICA"
exec "$PY" -m uvicorn semantica.explorer.app:app --host 0.0.0.0 --port 8000
