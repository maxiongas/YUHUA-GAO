// 优化后的 word.js - 流畅版本
const STEP = 0.008
class Word {
  _loadImagePromise = null
  _animater = null
  _scale = 0.1
  _maxScale = 1
  _step = STEP
  _precision = 2.5
  _animationActive = true  // 简化状态管理

  ctx = null
  offScreenCtx = null
  image = null
  stars = []

  constructor(dom, image) {
    this.loadImage(image)
    this._loadImagePromise.then(() => {
      this.initCanvas(dom)
    })
  }

  initCanvas(dom) {
    let canvas = dom

    const isCanvas = canvas.nodeName.toLowerCase() === 'canvas'
    if (!isCanvas) {
      canvas = document.createElement('canvas')
      dom.appendChild(canvas)
    }

    const { width, height } = this.image
    canvas.width = width
    canvas.height = height
    canvas.style.cssText = `width: ${width}px; height: ${height}px;`

    this.ctx = canvas.getContext('2d')
    
    const offScreenCanvas = canvas.cloneNode()
    this.offScreenCtx = offScreenCanvas.getContext('2d')
  }

  loadImage(image) {
    this._loadImagePromise = new Promise((resolve, reject) => {
      let imageElement = image
      if (!(imageElement instanceof HTMLElement)) {
        imageElement = new Image()
        imageElement.src = image
      }
      imageElement.onload = function() {
        resolve(this)
      }
      imageElement.onerror = function(error) {
        reject(error)
      }

      this.image = imageElement
    })
  }

  start() {
    this._animationActive = true
    this._loadImagePromise.then(() => {
      this.renderImage()
      this.createStars()
      this.render()
    })
  }

  stop() {
    this._animationActive = false
    if (this._animater) {
      cancelAnimationFrame(this._animater)
      this._animater = null
    }
  }

  createStars() {
    const { width, height } = this.ctx.canvas
    // 降低精度以提高性能
    const precision = this._precision * 1.5
    
    for (let x = 0; x < width; x += precision) {
      for (let y = 0; y < height; y += precision) {
        const data = this.ctx.getImageData(x, y, 1, 1).data
        if (data[3] === 255) {
          const star = new Star({ x, y })
          this.stars.push(star)
        }
      }
    }
    console.log(`创建了 ${this.stars.length} 个粒子`)
  }

  render() {
    if (!this._animationActive) return

    this._animater = requestAnimationFrame(() => {
      this.renderFrame()
      this.render()
    })
  }

  renderFrame() {
    // 缩放动画
    if (this._scale < this._maxScale) {
      this._scale += this._step
      this._step += STEP / 20  // 减慢加速
      this.ctx.canvas.style.transform = `scale(${Math.min(this._scale, this._maxScale)})`
    }

    // 使用离屏渲染
    this.updateAndRenderStars()
  }

  updateAndRenderStars() {
    const { width, height } = this.ctx.canvas
    
    // 只清除需要更新的区域，而不是整个画布
    this.offScreenCtx.clearRect(0, 0, width, height)
    
    // 批量更新和渲染
    for (let i = 0; i < this.stars.length; i++) {
      const star = this.stars[i]
      star.update()
      star.render(this.offScreenCtx)
    }

    // 一次性绘制到主画布
    this.ctx.clearRect(0, 0, width, height)
    this.ctx.drawImage(this.offScreenCtx.canvas, 0, 0)
  }

  clearCtx() {
    const { ctx } = this
    const { width, height } = ctx.canvas
    ctx.clearRect(0, 0, width, height)
  }
  
  renderImage() {
    const { ctx } = this
    const { width, height } = ctx.canvas
    ctx.drawImage(this.image, 0, 0, width, height)
  }
}

// 优化粒子参数
const INIT_SIZE = 0.3
const MAX_SIZE = 2.8
const SHRINK = 0.985        // 更慢的缩小速度
const GRAVITY = 0.5         // 减小重力
const FLOAT_STRENGTH = 0.03 // 浮动强度

class Star {
  constructor(options = {}) {
    this.x = options.x || 0
    this.y = options.y || 0
    this.originalX = this.x  // 记录原始位置
    this.originalY = this.y
    
    this.size = INIT_SIZE
    this.maxSize = MAX_SIZE + random(-0.5, 0.5)  // 随机最大尺寸
    this.shrink = SHRINK * random(0.995, 1.005)  // 随机缩小速度
    
    this.velocityX = random(-1.5, 1.5)
    this.velocityY = random(-1.5, 1.5)
    this.gravity = GRAVITY
    this.fall = false
    
    // 颜色增强
    const hue = random(0, 360)
    this.color = `hsla(${hue}, 80%, 65%, 0.9)`
    this.glowColor = `hsla(${hue}, 100%, 75%, 0.4)`
    
    // 浮动参数
    this.floatAngle = random(0, Math.PI * 2)
    this.floatSpeed = random(0.01, 0.03)
    this.floatRadius = random(2, 8)
    
    // 生命周期参数
    this.life = 0
    this.maxLife = random(80, 120)  // 达到最终状态的时间
    this.finalized = false
  }

  update() {
    this.life++
    
    // 如果还没达到最终状态
    if (!this.finalized) {
      // 尺寸增长
      this.size /= this.shrink
      
      // 判断是否达到最终状态
      if (this.size >= this.maxSize || this.life >= this.maxLife) {
        this.finalized = true
        this.size = Math.min(this.size, this.maxSize)
      } else {
        // 粒子运动
        if (this.fall) {
          this.velocityX *= 0.98  // 空气阻力
          this.velocityY *= 0.98
          this.velocityY += this.gravity * 0.5
        } else {
          // 向外扩散
          const dx = this.x - this.originalX
          const dy = this.y - this.originalY
          const distance = Math.sqrt(dx * dx + dy * dy)
          const force = Math.min(distance * 0.01, 0.2)
          
          this.velocityX += random(-force, force)
          this.velocityY += random(-force, force)
        }
        
        // 更新位置
        this.x += this.velocityX
        this.y += this.velocityY
        
        // 当移动一定距离后开始下落
        if (Math.abs(this.x - this.originalX) > 15 || 
            Math.abs(this.y - this.originalY) > 15) {
          this.fall = true
        }
      }
    } else {
      // 最终状态下的轻微浮动
      this.floatAngle += this.floatSpeed
      this.x = this.originalX + Math.cos(this.floatAngle) * this.floatRadius
      this.y = this.originalY + Math.sin(this.floatAngle * 0.8) * this.floatRadius
    }
  }

  render(ctx) {
    const x = this.x
    const y = this.y
    const size = this.size
    
    // 使用简单的矩形绘制，性能更好
    ctx.save()
    
    // 根据状态调整透明度
    const alpha = this.finalized ? 0.85 : 0.7
    const finalColor = this.color.replace(/[\d\.]+\)$/, `${alpha})`)
    
    // 主粒子
    ctx.fillStyle = finalColor
    ctx.fillRect(x, y, size, size)
    
    // 简单的发光效果（性能优化）
    if (this.finalized) {
      ctx.fillStyle = this.glowColor
      ctx.fillRect(x - 1, y - 1, size + 2, size + 2)
    }
    
    // 高光（只对最终状态的粒子）
    if (this.finalized && size > 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
      ctx.fillRect(x + size * 0.2, y + size * 0.2, size * 0.3, size * 0.3)
    }
    
    ctx.restore()
  }
}