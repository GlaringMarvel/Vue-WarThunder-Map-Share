// MapWithVehicle.vue
<template>
   <!-- 主容器 -->
  <div class="map-container">
    <!-- 地图容器：添加ref和调整样式 -->
    <!-- 添加动态宽度 -->
    <div 
      class="map-wrapper" 
      ref="mapWrapper"
      :style="{ width: mapSize + 'px' }" 
    >
      <!-- 基础地图图片：移除高度计算 -->
       <!-- 使用动态计算的地图路径 -->
       <!-- 图片加载完成事件 -->
      <img
        ref="mapImage"
        :src="currentMapImagePath" 
        alt="Map"
        class="map-image"
        @load="handleMapImageLoad"
        :style="{
          width: mapSize + 'px',  // 仅设置宽度，保持原比例
          height: 'auto'  // 自动高度保持比例
        }"
      />
      
      <!-- 动态载具组 -->
      <!-- 根据visible属性控制渲染 -->
      <div
        v-for="player in filteredVehicles"
        :key="player.id"
        class="player-container"
        :style="getContainerStyle(player)"
      >
        <!-- 可缩放的载具图标 -->
        <img
          :src="player.icon"
          :alt="`Vehicle ${player.id}`"
          class="player-icon"
          :style="getIconStyle(player)"
        />

        <!-- 载具标签 -->
        <div 
          class="player-label"
          :style="getLabelStyle(player)"
        >
          <!-- 玩家ID行 -->
          <div v-if="showPlayerId" class="label-id">
            {{ player.id }}
          </div>
          <!-- 载具名称行 -->
          <div v-if="showVehicleName" class="label-name">
            {{ player.label }}
          </div>
          <!-- 高度速度标签行 -->
          <div v-if="showHeight && player.high !== undefined" class="label-height" >
            H : {{ player.high }} m [ {{ player.speed }} km/h ]
          </div>
          <!-- 装填保护标签行 -->
          <div v-if="showReload && player.reload !== undefined" class="label-reload">
            {{ player.reload }}   {{player.protect_string}}
          </div>
        </div>

      </div>
    </div>

    <!-- 地图尺寸控制面板 -->
    <div class="controls">
      <label>地图尺寸: {{ mapSize }}px</label>
      <input
        type="range"
        :value="mapSize"
        @input="debouncedHandleMapSizeChange"
        min="200"
        max="1920"
        step="10"
      />
    </div>

    <!-- 快捷按钮组 -->
    <div class="preset-buttons">
      <button @click="setMapSize(400)">小</button>
      <button @click="setMapSize(600)">中</button>
      <button @click="setMapSize(800)">大</button>
      <button @click="setMapSize(1000)">超大</button>
      <button @click="setMapSize(1400)">巨大</button>
      <button @click="setMapSize(1920)">极限</button>
    </div>

        <!-- 地图模式切换按钮组 -->
    <div class="preset-buttons">
      <button @click="setMapMode(1)">陆战模式</button>
      <button @click="setMapMode(2)">空战模式</button>
    </div>

    <div class="preset-buttons">
      <button @click="setVehiclesSize(5)">无敌小</button>
      <button @click="setVehiclesSize(10)">图标巨小</button>
      <button @click="setVehiclesSize(15)">图标超小</button>
      <button @click="setVehiclesSize(20)">图标小</button>
      <button @click="setVehiclesSize(25)">图标中</button>
      <button @click="setVehiclesSize(30)">图标大</button>
      <button @click="setVehiclesSize(35)">图标超大</button>
    </div>

    <div class="preset-buttons">
      <!-- 玩家ID开关 -->
      <label>
        <input 
          type="checkbox" 
          v-model="showPlayerId"
        >
        玩家ID
      </label>
      
      <!-- 载具名称开关 -->
      <label>
        <input 
          type="checkbox" 
          v-model="showVehicleName"
        >
        载具名称
      </label>
      
      <!-- 高度标签开关 -->
      <label>
        <input 
          type="checkbox" 
          v-model="showHeight"
        >
        高度+速度[空战]
      </label>
      
      <!-- 无敌和装填开关 -->
      <label>
        <input 
          type="checkbox" 
          v-model="showReload"
        >
        装填+保护[陆战]
      </label>
    </div>

  </div>
</template>

<script>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { debounce } from 'lodash-es';

export default {
  setup() {
    // DOM引用
    const mapWrapper = ref(null);
    const mapImage = ref(null);
    
    // 当前地图模式（1为map01，2为map02）
    const currentMapMode = ref(1); // 默认使用陆战模式
    
    // 核心状态
    const mapSize = ref(600);            // 地图基础宽度
    const originalMapWidth = ref(0);     // 原始图片宽度（用于比例计算）
    //const moveTimer = ref(null);         // 移动定时器
    
    // 轮询定时器（提升到顶层作用域）
    const refreshInterval = ref(null);
    
    // 载具配置
    const INITIAL_VEHICLE_SIZE = 30;
    
    // 控制显示玩家ID和载具名称
    const showPlayerId = ref(false);
    const showVehicleName = ref(true);

    // 控制显示高度和速度标签
    const showHeight = ref(false);
    //const showSpeed = ref(false);

    //装填保护标签
    const showReload = ref(false);

    //图标匹配
    const vehicleIcons = {
      // 图标路径根据后端返回类型动态匹配
      exp_bomber: {
        enemy0: "/src/vehicle_picture/exp_bomber_f.png",
        enemy1: "/src/vehicle_picture/exp_bomber_e.png"
      },
      exp_assault: {
        enemy0: "/src/vehicle_picture/exp_assault_f.png",
        enemy1: "/src/vehicle_picture/exp_assault_e.png"
      },
      exp_fighter: {
        enemy0: "/src/vehicle_picture/exp_fighter_f.png",
        enemy1: "/src/vehicle_picture/exp_fighter_e.png"
      },
      exp_SPAA: {
        enemy0: "/src/vehicle_picture/exp_SPAA_f.png",
        enemy1: "/src/vehicle_picture/exp_SPAA_e.png"
      },
      exp_helicopter: {
        enemy0: "/src/vehicle_picture/exp_helicopter_f.png",
        enemy1: "/src/vehicle_picture/exp_helicopter_e.png"
      },
      exp_tank: {
        enemy0: "/src/vehicle_picture/exp_tank_f.png",
        enemy1: "/src/vehicle_picture/exp_tank_e.png"
      },
      exp_heavy_tank: {
        enemy0: "/src/vehicle_picture/exp_heavy_tank_f.png",
        enemy1: "/src/vehicle_picture/exp_heavy_tank_e.png"
      },
      exp_tank_destroyer: {
        enemy0: "/src/vehicle_picture/exp_tank_destroyer_f.png",
        enemy1: "/src/vehicle_picture/exp_tank_destroyer_e.png"
      },
    };

    //从 vehicles 响应式数组中筛选出 visible 为 true 的载具对象，返回一个新的数组
    const filteredVehicles = computed(() => {
      return vehicles.value.filter(player => player.visible);
      });


    // 地图比例计算
    const mapAspectRatio = computed(() => {
      return mapImage.value ? 
        mapImage.value.naturalWidth / mapImage.value.naturalHeight : 
        1/1;  // 默认1:1比例
    });

    // 坐标转换工具函数（支持多地图模式）
    const convertPosition = (rawPosition) => {
      // 第一步：验证输入数据有效性
      if (!rawPosition || typeof rawPosition.x !== 'number' || typeof rawPosition.y !== 'number') {
        return { x: -10, y: -10 };
      }
      
      // 第二步：声明变量存储计算结果
      let calculatedX, calculatedY;
      
      // 第三步：根据当前地图模式选择不同的坐标计算公式
      if (currentMapMode.value === 1) {
        switch(landOmode.value) {
          case 0: 
            calculatedX = ((landLength.value / 2) + rawPosition.x) / landLength.value;
            calculatedY = ((landLength.value / 2) - rawPosition.y) / landLength.value;
            break;
          case 1: // 公式1：基于数值1的坐标转换
            calculatedX = rawPosition.x / landLength.value;
            calculatedY = (landLength.value - rawPosition.y) / landLength.value;
            break;
          case 2: // 公式2：基于数值2的坐标转换
            calculatedX = rawPosition.x  / landLength.value;
            calculatedY = ( - rawPosition.y ) / landLength.value;
            break;
          case 3:
            calculatedX = ( landLength.value + rawPosition.x ) / landLength.value;
            calculatedY = ( landLength.value - rawPosition.y ) / landLength.value;
            break;
          case 4:
            calculatedX = ( landLength.value + rawPosition.x ) / landLength.value;
            calculatedY = ( - rawPosition.y ) / landLength.value;
            break;
          case 5:
            calculatedX = ( rawPosition.x - 4096 ) / landLength.value;
            calculatedY = ( - rawPosition.y ) / landLength.value;
            break;
          case 6:
            calculatedX = ( rawPosition.x - 1024 ) / landLength.value;
            calculatedY = ( landLength.value + 1024 - rawPosition.y ) / landLength.value;
            break;
          case 7:
            calculatedX = ( rawPosition.x - 1024 ) / landLength.value;
            calculatedY = ( landLength.value - rawPosition.y ) / landLength.value;
            break;
          case 9:
            calculatedX = rawPosition.x / landLength.value;
            calculatedY = ( landLength.value + 2048 - rawPosition.y ) / landLength.value;
            break;
          case 14:
            calculatedX = ( rawPosition.x - 3060 ) / landLength.value;
            calculatedY = ( landLength.value + 1600 - rawPosition.y ) / landLength.value;
            break;
          case 15: 
            calculatedX = ((landLength.value / 2) - 832 + rawPosition.x) / landLength.value;
            calculatedY = ((landLength.value / 2) - 584 - rawPosition.y) / landLength.value;
            break;
          case 16: 
            calculatedX = rawPosition.x / landLength.value;
            calculatedY = ( landLength.value + 128 - rawPosition.y ) / landLength.value;
            break;
          default: // 默认公式：保持原有逻辑
            calculatedX = ((landLength.value / 2) + rawPosition.x) / landLength.value;
            calculatedY = ((landLength.value / 2) - rawPosition.y) / landLength.value;
        }
      } else {
        switch(airOmode.value) {
          case 0: 
            calculatedX = ((airLength.value / 2) + rawPosition.x) / airLength.value;
            calculatedY = ((airLength.value / 2) - rawPosition.y) / airLength.value;
            break;
          case 8: 
            calculatedX = ((airLength.value / 2) - 4096 + rawPosition.x) / airLength.value;
            calculatedY = ((airLength.value / 2) - 12288 - rawPosition.y) / airLength.value;
            break;
          case 10: 
            calculatedX = ((airLength.value / 2) - 20240 + rawPosition.x) / airLength.value;
            calculatedY = ((airLength.value / 2) + 4096 - rawPosition.y) / airLength.value;
            break;
          case 11: 
            calculatedX = ((airLength.value / 2) + 8192 + rawPosition.x) / airLength.value;
            calculatedY = ((airLength.value / 2) - 8192 - rawPosition.y) / airLength.value;
            break;
          case 12: 
            calculatedX = ((airLength.value / 2) + 4096 + rawPosition.x) / airLength.value;
            calculatedY = ((airLength.value / 2) - 16384 - rawPosition.y) / airLength.value;
            break;
          case 13: 
            calculatedX = ((airLength.value / 2) - 10240 + rawPosition.x) / airLength.value;
            calculatedY = ((airLength.value / 2) - 9216 - rawPosition.y) / airLength.value;
            break;
          default: // 默认公式：保持原有逻辑
            calculatedX = ((airLength.value / 2) + rawPosition.x) / airLength.value;
            calculatedY = ((airLength.value / 2) - rawPosition.y) / airLength.value;
        }
      }
      
      // 第四步：根据地图模式应用不同限制
      if (currentMapMode.value === 1) {
        // 陆战模式限制在0-1范围
        return {
          x: Math.max(0, Math.min(1, calculatedX)),
          y: Math.max(0, Math.min(1, calculatedY))
        };
      } else {
        // 空战模式不限制范围
        return { x: calculatedX, y: calculatedY };
      }
    };

    // 载具移动逻辑（增强版）
    const updateVehiclePosition = (player) => {
      // 如果没有有效地图尺寸信息则跳过计算
      if (!originalMapWidth.value || !mapSize.value) return;

      // 仅使用地图缩放比例
      //const currentScale = mapSize.value / originalMapWidth.value;
      
      // 安全获取并转换坐标
      const position = convertPosition(player.currentPos);
      
      // 以下为新增注释说明：
      // 1. 先对原始坐标执行用户指定的数学运算：(value - 2048)/4096
      // 2. 再进行归一化处理确保在0-1范围内
      // 修改后的convertPosition函数已包含这两步计算
      
      // 计算绝对像素位置
      const pixelX = position.x * mapSize.value;
      const pixelY = position.y * (mapSize.value / mapAspectRatio.value);
      
      // 保持用户自定义尺寸
      const effectiveSize = userVehicleSizes.value[player.id] 
        || player.size 
        || INITIAL_VEHICLE_SIZE;
      
      // 仅更新显示相关属性
      player.pixelPosition = { x: pixelX, y: pixelY };
      player.size = effectiveSize; // 确保尺寸不被重置
    };

    // 监听地图尺寸变化
    // watch(() => mapSize.value, (newSize) => {
    //   // 处理缩放后的布局调整
    //   requestAnimationFrame(() => {
    //     // 可以在这里添加缩放完成后的处理逻辑
    //   });
    // });
    
    // 载具数据集（改为响应式数据）
    const vehicles = ref([]);

    // 定义地图变量
    const mapName = ref(''); // 地图名称
    const airLength = ref(0); // 空中地图边长
    const landLength = ref(0); //  陆地地图边长
    const airOmode = ref(0);//  空战地图坐标点
    const landOmode = ref(0);//  地陆地图坐标点




    // 新增：地图路径映射表（按需求扩展）
    const mapImages = ref({
      '车库': [
        './src/components/map/default.jpg',
        './src/components/map/default.jpg'
      ],
      //陆历
      '第二次阿拉曼战役': [
        './src/components/map/Avg africa desert tankmap.jpg',     // 模式1
        './src/components/map/Avg africa desert map.jpg'     // 模式2
      ],
      '阿尔卑斯 冰封谷': [
        './src/components/map/Avg snow alps tankmap.jpg',        // 模式1
        './src/components/map/Avg snow alps map.jpg'         // 模式2
      ],
      '柏林 国会大厦': [
        './src/components/map/Avg berlin tankmap.jpg',
        './src/components/map/Berlin map.jpg'
      ],
      '东欧': [
        './src/components/map/Avg eastern europe tankmap.jpg',
        './src/components/map/Avg eastern europe map.jpg'
      ],
      '芬兰': [
        './src/components/map/Avg finland tankmap.jpg',
        './src/components/map/Avg finland map.jpg'
      ],
      '瓜岛丛林': [
        './src/components/map/Avg guadalcanal tankmap.jpg',
        './src/components/map/Guadalcanal map.jpg'
      ],
      '许特根森林': [
        './src/components/map/Avg hurtgen tankmap.jpg',
        './src/components/map/Avg hurtgen map.jpg'
      ],
      '爱尔兰 灰烬之川': [
        './src/components/map/Avg ireland tankmap.jpg',
        './src/components/map/Arcade ireland map.jpg'
      ],
      '卡累利阿': [
        './src/components/map/Avg karelia forest a tankmap.jpg',
        './src/components/map/Avg karelia forest a map.jpg'
      ],
      '喀尔巴迁山': [
        './src/components/map/Avg karpaty passage tankmap.jpg',
        './src/components/map/Avg karpaty passage map.jpg'
      ],
      '库尔斯克': [
        './src/components/map/Avg kursk villages tankmap.jpg',
        './src/components/map/Kursk map.jpg'
      ],
      '库班': [
        './src/components/map/Avg krymsk tankmap.jpg',
        './src/components/map/Krymsk map.jpg'
      ],
      '莫兹多克': [
        './src/components/map/Avg mozdok tankmap.jpg',
        './src/components/map/Mozdok map.jpg'
      ],
      '诺曼底': [
        './src/components/map/Avg normandy tankmap.jpg',
        './src/components/map/Avg normandy map.jpg'
      ],
      '波兰': [
        './src/components/map/Avg poland tankmap.jpg',
        './src/components/map/Avg poland map.jpg'
      ],
      '莱茵河畔': [
        './src/components/map/Avg rheinland tankmap.jpg',
        './src/components/map/Avg rheinland map.jpg'
      ],
      '斯大林格勒': [
        './src/components/map/Avg stalingrad factory tankmap.jpg',
        './src/components/map/Stalingrad w map.jpg'
      ],
      '突尼斯': [
        './src/components/map/Avg tunisia desert tankmap.jpg',
        './src/components/map/Avg tunisia desert map.jpg'
      ],
      '沃洛科拉姆斯克': [
        './src/components/map/Avg volokolamsk tankmap.jpg',
        './src/components/map/Avg volokolamsk map.jpg'
      ],
      '西奈半岛': [
        './src/components/map/Avg egypt sinai tankmap.jpg',
        './src/components/map/Avg egypt sinai map.jpg'
      ],
      '朝鲜 三八线': [
        './src/components/map/Avg korea lake tankmap.jpg',
        './src/components/map/Avg korea lake map.jpg'
      ],
      '废弃工厂': [
        './src/components/map/Avg abandoned factory tankmap.jpg',
        './src/components/map/Avg abandoned factory map.jpg'
      ],
      '阿登': [
        './src/components/map/Avg ardennes tankmap.jpg',
        './src/components/map/Avg ardennes map.jpg'
      ],
      '日本': [
        './src/components/map/Avg japan tankmap.jpg',
        './src/components/map/Avg japan map.jpg'
      ],
      '富尔达': [
        './src/components/map/Avg fulda tankmap.jpg',
        './src/components/map/Avg fulda map.jpg'
      ],
      '中东': [
        './src/components/map/Avg syria tankmap.jpg',
        './src/components/map/Avg syria map.jpg'
      ],
      '马奇诺防线': [
        './src/components/map/Avg sector montmedy tankmap.jpg',
        './src/components/map/Avg sector montmedy map.jpg'
      ],
      '意大利 坎帕尼亚': [
        './src/components/map/Avg lazzaro italy new city tankmap.jpg',
        './src/components/map/Avg lazzaro italy map.jpg'
      ],
      '美国 沙漠之城': [
        './src/components/map/Avg american valley tankmap.jpg',
        './src/components/map/Avg american valley map.jpg'
      ],
      '越南': [
        './src/components/map/Avg vietnam hills tankmap.jpg',
        './src/components/map/Avg vietnam hills map.jpg	'
      ],
      '阿拉斯加 都市丛林': [
        './src/components/map/Avg alaska town tankmap.jpg',
        './src/components/map/Avg alaska town map.jpg'
      ],
      '货运港口': [
        './src/components/map/Avg container port tankmap.jpg',
        './src/components/map/Avg container port map.jpg'
      ],
      '瑞典': [
        './src/components/map/Avg sweden tankmap.jpg',
        './src/components/map/Avg sweden map.jpg'
      ],
      '谢韦尔斯克-13': [
        './src/components/map/Avg soviet suburban tankmap.jpg',
        './src/components/map/Avg soviet suburban map.jpg'
      ],
      '红色沙漠': [
        './src/components/map/Avg red desert tankmap.jpg',
        './src/components/map/Avg red desert map.jpg'
      ],
      '布雷斯劳': [
        './src/components/map/Avg breslau tankmap.jpg',
        './src/components/map/Avg breslau map.jpg'
      ],
      '航天港': [
        './src/components/map/Avg western europe tankmap.jpg',
        './src/components/map/Avg western europe map.jpg'
      ],
      '咸海': [
        './src/components/map/Avg aral sea tankmap.jpg',
        './src/components/map/Avg aral sea map.jpg'
      ],
      '日耀之城': [
        './src/components/map/Avg israel tankmap.jpg',
        './src/components/map/Avg israel map.jpg'
      ],
      '山野荒城': [
        './src/components/map/Avg abandoned town tankmap.jpg',
        './src/components/map/Avg abandoned town map.jpg'
      ],
      '山麓之邦': [
        './src/components/map/Avg northern india tankmap.jpg',
        './src/components/map/Avg northern india map.jpg'
      ],
      '极北之地': [
        './src/components/map/Avg arctic tankmap.jpg',
        './src/components/map/Avg arctic map.jpg'
      ],
      '黄金矿场': [
        './src/components/map/Avg northern valley tankmap.jpg',
        './src/components/map/Avg northern valley map.jpg'
      ],
      '波兰 冬季': [
        './src/components/map/Avg poland snow tankmap.jpg',
        './src/components/map/Avg poland snow map.jpg'
      ],
      '阿登 冬季': [
        './src/components/map/Avg ardennes snow tankmap.jpg',
        './src/components/map/Avg ardennes snow map.jpg'
      ],
      '马奇诺防线 冬季': [
        './src/components/map/Avg sector montmedy snow tankmap.jpg',
        './src/components/map/Avg sector montmedy snow map.jpg'
      ],
      '谢韦尔斯克-13	冬季': [
        './src/components/map/Avg soviet suburban snow tankmap.jpg',
        './src/components/map/Avg soviet suburban snow map.jpg'
      ],
      '伊比利亚古堡': [
        './src/components/map/Avg iberian castle tankmap.jpg	',
        './src/components/map/Avg iberian castle map.jpg'
      ],
      '2271号测试基地': [
        './src/components/map/Avg soviet range tankmap.jpg',
        './src/components/map/Avg soviet range map.jpg'
      ],
      '弗兰德斯': [
        './src/components/map/Avg vlaanderen tankmap.jpg',
        './src/components/map/Avg vlaanderen map.jpg'
      ],
      '北河南省': [
        './src/components/map/Avg netherlands tankmap.jpg',
        './src/components/map/Avg netherlands map.jpg'
      ],
      '东欧': [
        './src/components/map/Avg eastern europe tankmap.jpg',
        './src/components/map/Avg eastern europe map.jpg'
      ],
      '阿提卡': [
        './src/components/map/Avg Attika tankmap.jpg',
        './src/components/map/Avg Attika map.jpg'
      ],
      '新罗西斯克': [
        './src/components/map/Avg port novorossiysk tankmap.jpg',
        './src/components/map/Avg port novorossiysk map.jpg'
      ],
      //空历
      '阿富汗': [
        './src/components/map/Air afghan map.jpg',
        './src/components/map/Air afghan map.jpg'
      ],
      '丹麦': [
        './src/components/map/Air denmark map.jpg',
        './src/components/map/Air denmark map.jpg'
      ],
      '洛基峡谷': [
        './src/components/map/Air grand canyon map.jpg',
        './src/components/map/Air grand canyon map.jpg'
      ],
      '戈兰高地': [
        './src/components/map/Air israel map.jpg',
        './src/components/map/Air israel map.jpg'
      ],
      '勘察加半岛': [
        './src/components/map/Air kamchatka map.jpg',
        './src/components/map/Air kamchatka map.jpg'
      ],
      '比利牛子山': [
        './src/components/map/Air pyrenees map.jpg',
        './src/components/map/Air pyrenees map.jpg'
      ],
      '大都会': [
        './src/components/map/Air skyscraper city map.jpg',
        './src/components/map/Air skyscraper city map.jpg'
      ],
      '斯摩棱斯克': [
        './src/components/map/Air smolensk map.jpg',
        './src/components/map/Air smolensk map.jpg'
      ],
      '香港': [
        './src/components/map/Air south eastern city map.jpg',
        './src/components/map/Air south eastern city map.jpg'
      ],
      '晴天石柱': [
        './src/components/map/Air southeastern cliffs map.jpg',
        './src/components/map/Air southeastern cliffs map.jpg'
      ],
      '空战越南': [
        './src/components/map/Air vietnam map.jpg',
        './src/components/map/Air vietnam map.jpg'
      ],
      '幽邃峡谷': [
        './src/components/map/Mysteious valley.jpg',
        './src/components/map/Mysteious valley.jpg'
      ],
      '西班牙': [
        './src/components/map/Spain map.jpg',
        './src/components/map/Spain map.jpg'
      ],
      '莫斯科': [
        './src/components/map/Moscow map.jpg',
        './src/components/map/Moscow map.jpg'
      ],
      '马尔维纳斯群岛': [
        './src/components/map/Falkland Islands map.jpg',
        './src/components/map/Falkland Islands map.jpg'
      ],
      '郑州': [
        './src/components/map/Zhenzhou map.jpg',
        './src/components/map/Zhenzhou map.jpg'
      ],
      '西西里': [
        './src/components/map/Sicily map.jpg',
        './src/components/map/Sicily map.jpg'
      ],
      '愚人节活动': [
        './src/components/map/Big.jpg',
        './src/components/map/Big.jpg'
      ]
    });

    // 新增：计算当前地图图片路径
    const currentMapImagePath = computed(() => {
      // 获取当前地图模式对应的索引（模式1对应数组0号元素）
      const modeIndex = currentMapMode.value - 1;
      // 从映射表中获取对应地图路径，若未找到则使用默认值
      return mapImages.value[mapName.value]?.[modeIndex] 
        || './src/components/map/default.jpg';
    });




    // 从后端获取载具数据的方法
    const fetchVehiclesData = async () => {
      try {
        const response = await fetch('/api/vehicles');
        
        // 响应验证
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        // 数据格式验证
        if (!Array.isArray(data.vehicles)) {
          throw new Error('Invalid data format: expected an array in vehicles field');
        }
        
        // 提取地图数据字段
        if (data.mapName) mapName.value = data.mapName;
        if (data.airLength !== undefined) airLength.value = data.airLength;
        if (data.landLength !== undefined) landLength.value = data.landLength;
        if (data.airOmode !== undefined) airOmode.value = data.airOmode;
        if (data.landOmode !== undefined) landOmode.value = data.landOmode;
    
        
        updateVehicles(data.vehicles);
      } catch (error) {
        console.error('获取载具数据失败:', error);
        // 可选：添加用户提示机制
        // showErrorNotification('载具数据加载失败，请检查网络连接');
      }
    };

    // 更新载具列表的方法
    const updateVehicles = (data) => {
      // 类型校验
      if (!Array.isArray(data)) {
        console.warn('updateVehicles received invalid data', data);
        return;
      }
      
      // 保留现有用户自定义尺寸
      const currentSizes = { ...userVehicleSizes.value };
      
      vehicles.value = data
        .filter(player => player && typeof player === 'object')
        .map(player => ({
          num:  player.num,
          id: player.id,
          // 优先使用用户自定义尺寸
          size: currentSizes[player.id] !== undefined 
            ? currentSizes[player.id] 
            : player.size || INITIAL_VEHICLE_SIZE,

          //icon: vehicleIcons[player.type] || vehicleIcons.exp_tank,
          // 修改载具数据映射逻辑（修改此段代码）
          icon: (() => {
            // 先获取基础类型配置
            const baseType = player.type || 'exp_tank';
            // 强制转换 enemy 为数字，并确定状态
            const enemyValue = Number(player.enemy);
            const enemyState = isNaN(enemyValue) ? 'enemy0' : (enemyValue === 1 ? 'enemy1' : 'enemy0');
            
            // 优先使用精确匹配，否则使用基础类型默认值，最后使用全局默认
            return (
              vehicleIcons[baseType]?.[enemyState] ||  // 精确匹配
              vehicleIcons[baseType]?.enemy0 ||        // 当前类型默认 enemy0
              vehicleIcons.exp_tank?.enemy0           // 最终兜底：使用坦克图标
            );  
            // return (
            //   vehicleIcons[baseType]?.[enemyState] ||  // 精确匹配
            //   vehicleIcons[baseType]?.enemy0 ||        // 当前类型默认 enemy0
            //   vehicleIcons.default[enemyState] ||     // 全局匹配 enemyState
            //   vehicleIcons.default.enemy0             // 最终兜底
            // );
          })(),

          label: player.label || `载具${player.id}`,
          high:  player.high || 0,
          currentPos: player.position || { x: -10, y: -10 },
          speed: player.speed || '0',
          reload: player.reload || '0',
          protect_string: player.protect === 1 ? "!!!保护!!!" : " ",
          visible: player.visible !== undefined ? player.visible : false,
          type: player.type
        }))
        // 过滤无效ID
        .filter(player => player.id !== undefined && player.id !== null);
        
      // 强制触发缩放计算
      if (originalMapWidth.value && vehicles.value.length > 0) {
        vehicles.value.forEach(player => {
          updateVehiclePosition(player);
        });
      }
    };

    
    // 生命周期：组件挂载
    onMounted(() => {
      // 初始化载具数据（通过图片加载事件触发）
      if (mapImage.value.complete) {
        initVehicles();
      } else {
        mapImage.value.onload = initVehicles;
      }
      
      //const userVehicleStates = ref({}); // 存储用户自定义状态
      // 初始加载载具数据
      fetchVehiclesData();
      
      // 启动轮询（使用顶层作用域定时器）
      refreshInterval.value = setInterval(() => {
        fetchVehiclesData();
      }, 300);
    });

    // 生命周期：组件卸载
    onBeforeUnmount(() => {
      // 清除轮询定时器（完整清除逻辑）
      if (refreshInterval.value) {
        clearInterval(refreshInterval.value);
        refreshInterval.value = null;
      }
    });

    // 计算属性：当前缩放比例
    const scale = computed(() => {
      return originalMapWidth.value ? mapSize.value / originalMapWidth.value : 0;
    });
    
    // 计算属性：保持比例的高度
    const mapHeight = computed(() => {
      return mapSize.value / mapAspectRatio.value;  // 通过比例计算高度
    });

    // 修改容器样式计算方法
    const getContainerStyle = (player) => {
      // 使用更精确的位置数据
      const position = player.pixelPosition || { x: -10, y: -10 };
      
      return {
        left: `${position.x}px`,
        top: `${position.y}px`,
        transition: 'all 0.1s linear'
      };
    };

    // 修改图标样式计算方法
    const getIconStyle = (player) => {
      // 仅使用用户自定义尺寸（优先级最高）
      const effectiveSize = userVehicleSizes.value[player.id] 
        || player.size 
        || INITIAL_VEHICLE_SIZE;
      
      // 仅使用地图缩放比例计算
      const actualSize = effectiveSize * (scale.value || 1);
      
      return {
        width: `${actualSize}px`,
        height: `${actualSize}px`,
        transition: 'all 0.1s linear'
      };
    };

    // 计算标签样式（基于缩放比例）
    const getLabelStyle = (player) => {
      const iconSize = player.size * scale.value;
      
      // 计算基础偏移量
      let baseOffset = iconSize * 0.3;
      
      // 新增：根据显示内容动态调整偏移量
      // 每个额外显示的标签增加0.3倍图标高度的偏移
      let extraCount = 0;
      if (showPlayerId.value) extraCount++;
      if (showHeight.value) extraCount++;
      //if (showSpeed.value) extraCount++;
      
      // 计算总偏移量
      const totalOffset = baseOffset + extraCount * iconSize * 0.5;

      return {
        top: `-${totalOffset}px`,
        left: `${Math.floor(iconSize * 0.5)}px`,
        fontSize: `${Math.max(10, Math.floor(iconSize * 0.3))}px`,
        transition: 'all 0.1s linear'
      };
    };

    // 图片加载完成初始化
    const initVehicles = () => {
      if (mapImage.value.naturalWidth) {
        originalMapWidth.value = mapImage.value.naturalWidth;
        // 立即执行一次数据更新以确保初始渲染
        if (vehicles.value.length > 0) {
          vehicles.value.forEach(player => {
            updateVehiclePosition(player);
          });
        }
      }
    };
    
    // 地图尺寸变更处理
    const handleMapSizeChange = (event) => {
      const newSize = parseInt(event.target.value);
      if (!isNaN(newSize) && newSize >= 200 && newSize <= 1920) {
        mapSize.value = newSize;
        
        // 添加尺寸变化后的更新队列
        requestAnimationFrame(() => {
          // 更新所有载具的缩放比例
          if (vehicles.value.length > 0) {
            vehicles.value.forEach(player => {
              updateVehiclePosition(player);
            });
          }
          
          // 可选：添加尺寸变化完成事件通知
          // emitMapSizeChangeEvent(newSize);
        });
      }
    };

    //设置地图尺寸方法增强版
    const setMapSize = (size) => {
      if (!isNaN(size) && size >= 200 && size <= 1920) {
        mapSize.value = size;
        
        // 使用 nextTick 确保 DOM 更新后再执行计算
        setTimeout(() => {
          if (vehicles.value.length > 0) {
            vehicles.value.forEach(player => {
              updateVehiclePosition(player);
            });
          }
        }, 50);
      }
    };
    
    // 防抖处理
    const debouncedHandleMapSizeChange = debounce(handleMapSizeChange, 100);
    
    // 仅保留核心尺寸控制状态
    const userVehicleSizes = ref({}); // 用普通对象存储用户自定义尺寸

    // 核心尺寸控制方法（完全复用原始逻辑）
    const setVehiclesSize = (size) => {
      if (!isNaN(size) && size >= 10 && size <= 150) {
        vehicles.value.forEach(player => {
          // 直接更新用户自定义尺寸
          userVehicleSizes.value[player.id] = size;
          // 同步更新当前对象（用于初始渲染）
          player.size = size;
        });
      }
    };

    // 设置地图模式的方法
    const setMapMode = (mode) => {
      if (currentMapMode.value !== mode) {
        currentMapMode.value = mode;
        // 地图模式变化后重新获取载具数据
        fetchVehiclesData();
      }
    };

    return {
      mapWrapper,
      mapImage,
      mapSize,
      mapHeight,
      vehicles,
      getContainerStyle,
      getIconStyle,
      getLabelStyle,
      debouncedHandleMapSizeChange,
      setMapSize,
      setVehiclesSize,
      filteredVehicles,
      setMapMode, // 导出新方法
      currentMapMode, // 导出currentMapMode使模板可访问
      
      // 计算属性
      currentMapImagePath,
      // 地图变量
      mapName,
      airLength,
      landLength,
      airOmode,
      landOmode,

      //复选框变量
      showPlayerId,
      showVehicleName,
      showHeight,
      showReload
      //showSpeed,
    };
  }
};
</script>

<style scoped>
.map-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 20px;
}

.map-wrapper {
  position: relative;
  width: fit-content;
  height: fit-content;
  overflow: hidden;
  border: 2px solid #333;
}

/* 地图图片 */
.map-image {
  display: block;
  width: 100%;
  height: auto;
  transition: all 0.1s ease;
}

.player-container {
  position: absolute;
  transform: translate(-50%, -50%);
}

/* 载具图标 */
.player-icon {
  position: relative;
  z-index: 10;
  transition: all 0.1s linear;
}

/* 载具标签 */
.player-label {
  position: absolute;
  bottom: 0;
  top: -40px;  /* 固定值：直接设置固定距离 */
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  padding: 2px 6px;
  /* background: rgba(0, 0, 0, 0.7); */
  color: white;
  border-radius: 4px;
  z-index: 11;
  transition: all 0.1s linear;
  font-size: 80%; /* 稍小字体 */
  opacity: 0.8;   /* 稍低透明度 */
}

.controls {
  width: 100%;
  max-width: 600px;
}

.controls label {
  display: block;
  margin-bottom: 8px;
  font-weight: bold;
}

.controls input[type="range"] {
  width: 100%;
}

.preset-buttons {
  margin-top: 1rem;
}

.preset-buttons button {
  margin: 0 10px;
  padding: 8px 16px;
  background: #42b983;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.3s;
}

.preset-buttons button:hover {
  background: #359269;
}
</style>