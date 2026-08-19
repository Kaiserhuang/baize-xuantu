#!/usr/bin/env bash
# 向后端导入示例情报数据（节点+边），用于端到端联调演示
# 用法: bash scripts/seed-intel.sh
# 前置: 后端已在 http://localhost:8000 运行
set -e

SEED="D:/workspace/baize-xuantu/frontend/src/assets/seed-intel.json"
URL="http://localhost:8000/api/import"

if [ ! -f "$SEED" ]; then
  echo ">>> 找不到种子文件: $SEED"; exit 1
fi

echo ">>> 导入示例情报 -> $URL"
curl -s -F "file=@$SEED;filename=intel.json" "$URL"
echo ""
echo ">>> 当前图谱统计:"
curl -s "http://localhost:8000/api/graph/stats"
echo ""
